using System.Buffers.Text;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Ats.Modules.Interviews.Application.Interviews;
using Microsoft.Extensions.Logging;
using StackExchange.Redis;

namespace Ats.Modules.Interviews.Infrastructure;

// Keyed by the ticket's SHA-256, so nothing read out of Redis works as a ticket.
public sealed class RedisInterviewRoomTicketStore : IInterviewRoomTicketStore
{
    // Enough to open the connection right after asking; a leaked ticket is soon worthless.
    private static readonly TimeSpan TicketLifetime = TimeSpan.FromSeconds(60);
    private const int TicketSizeBytes = 32;
    private const string KeyPrefix = "interview-room:ticket:";

    private readonly IDatabase _database;
    private readonly ILogger<RedisInterviewRoomTicketStore> _logger;

    public RedisInterviewRoomTicketStore(
        IConnectionMultiplexer connectionMultiplexer, ILogger<RedisInterviewRoomTicketStore> logger)
    {
        _database = connectionMultiplexer.GetDatabase();
        _logger = logger;
    }

    public async Task<string?> IssueAsync(InterviewRoomTicketClaims claims)
    {
        var ticket = Base64Url.EncodeToString(RandomNumberGenerator.GetBytes(TicketSizeBytes));
        try
        {
            await _database.StringSetAsync(KeyOf(ticket), JsonSerializer.Serialize(claims), TicketLifetime);
            return ticket;
        }
        catch (Exception exception) when (exception is RedisException or RedisTimeoutException)
        {
            _logger.LogError(exception, "Could not store an interview room ticket; nobody can join a room");
            return null;
        }
    }

    public async Task<InterviewRoomTicketClaims?> ConsumeAsync(string ticket)
    {
        RedisValue stored;
        try
        {
            // GETDEL reads and deletes in one step, so two racing connections can't both use one ticket.
            stored = await _database.StringGetDeleteAsync(KeyOf(ticket));
        }
        catch (Exception exception) when (exception is RedisException or RedisTimeoutException)
        {
            _logger.LogError(exception, "Could not check an interview room ticket; refusing the connection");
            return null;
        }

        return stored.IsNull ? null : JsonSerializer.Deserialize<InterviewRoomTicketClaims>(stored.ToString());
    }

    private static RedisKey KeyOf(string ticket) =>
        KeyPrefix + Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(ticket)));
}
