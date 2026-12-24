using System.Security.Claims;
using Asp.Versioning;
using Ats.Modules.Interviews.Application.Interviews;
using Ats.Shared.Kernel;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace Ats.Modules.Interviews.Api;

// Open to both token types; the handlers check that the caller holds the seat their token asks for.
[ApiController]
[Authorize]
[ExemptFromTenantRateLimit]
[Route("api/v{version:apiVersion}/interview-room")]
[ApiVersion("1.0")]
public sealed class InterviewRoomController : ControllerBase
{
    private readonly ISender _sender;
    private readonly ICurrentTenant _currentTenant;

    public InterviewRoomController(ISender sender, ICurrentTenant currentTenant)
    {
        _sender = sender;
        _currentTenant = currentTenant;
    }

    [HttpGet("{roomToken}")]
    public async Task<IActionResult> Join(string roomToken)
    {
        var result = await _sender.Send(new JoinInterviewRoomQuery(roomToken, CurrentCaller()));
        return result.IsSuccess
            ? Ok(result.Value)
            : NotFound(new { result.Error.Code, result.Error.Message });
    }

    // A ticket opens one call connection, so the client asks for a new one for every attempt.
    [HttpPost("{roomToken}/ticket")]
    public async Task<IActionResult> IssueTicket(string roomToken)
    {
        var result = await _sender.Send(new IssueInterviewRoomTicketCommand(roomToken, CurrentCaller()));
        return result.IsSuccess ? Ok(result.Value) : MapFailure(result.Error);
    }

    [HttpPost("{roomToken}/network-check")]
    public async Task<IActionResult> IssueNetworkCheck(string roomToken)
    {
        var result = await _sender.Send(new IssueInterviewRoomNetworkCheckCommand(roomToken, CurrentCaller()));
        return result.IsSuccess ? Ok(result.Value) : MapFailure(result.Error);
    }

    // For everyone in the call at once; leaving is done on the call connection itself.
    [HttpPost("{roomToken}/end")]
    public async Task<IActionResult> EndForEveryone(string roomToken)
    {
        var result = await _sender.Send(new EndInterviewRoomCommand(roomToken, CurrentCaller()));
        return result.IsSuccess ? NoContent() : MapFailure(result.Error);
    }

    private InterviewRoomCaller CurrentCaller()
    {
        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        return User.HasClaim(TokenTypes.ClaimName, TokenTypes.Candidate)
            ? new InterviewRoomCaller(InterviewRoomRole.Candidate, userId, TenantId: null)
            : new InterviewRoomCaller(InterviewRoomRole.Interviewer, userId, _currentTenant.TenantId);
    }

    // Anything else is answered like a missing room.
    private IActionResult MapFailure(Error error) => error.Code switch
    {
        "interview.room_not_open" or "interview.room_full" => Conflict(new { error.Code, error.Message }),
        "interview.room_end_not_allowed" => StatusCode(StatusCodes.Status403Forbidden, new { error.Code, error.Message }),
        "interview.room_ticket_unavailable" =>
            StatusCode(StatusCodes.Status503ServiceUnavailable, new { error.Code, error.Message }),
        _ => NotFound(new { error.Code, error.Message })
    };
}
