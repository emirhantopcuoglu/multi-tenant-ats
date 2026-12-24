using System.Security.Claims;
using Ats.Modules.Interviews.Application.Interviews;

namespace Ats.Modules.Interviews.Api.Authorization;

// Carries a ticket's claims from the call handshake into the hub.
internal static class InterviewRoomPrincipal
{
    private const string RoomTokenClaim = "interview_room_token";
    private const string RoleClaim = "interview_room_role";
    private const string TenantIdClaim = "interview_room_tenant_id";

    public static ClaimsPrincipal Create(InterviewRoomTicketClaims ticket, string authenticationType)
    {
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, ticket.Caller.UserId.ToString()),
            new(RoleClaim, ticket.Caller.Role.ToString()),
            new(RoomTokenClaim, ticket.RoomToken)
        };
        if (ticket.Caller.TenantId is { } tenantId)
            claims.Add(new Claim(TenantIdClaim, tenantId.ToString()));

        return new ClaimsPrincipal(new ClaimsIdentity(claims, authenticationType));
    }

    public static InterviewRoomTicketClaims Read(ClaimsPrincipal principal)
    {
        var tenantId = principal.FindFirstValue(TenantIdClaim);
        var caller = new InterviewRoomCaller(
            Enum.Parse<InterviewRoomRole>(principal.FindFirstValue(RoleClaim)!),
            Guid.Parse(principal.FindFirstValue(ClaimTypes.NameIdentifier)!),
            tenantId is null ? null : Guid.Parse(tenantId));

        return new InterviewRoomTicketClaims(principal.FindFirstValue(RoomTokenClaim)!, caller);
    }
}
