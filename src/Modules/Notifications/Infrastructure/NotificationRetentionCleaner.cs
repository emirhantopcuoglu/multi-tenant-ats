using Ats.Shared.Kernel;
using Microsoft.EntityFrameworkCore;

namespace Ats.Modules.Notifications.Infrastructure;

// A read notification goes a period after it was read, an unread one a longer period after it was sent.
public sealed class NotificationRetentionCleaner : IRetentionCleaner
{
    private readonly NotificationsDbContext _db;

    public NotificationRetentionCleaner(NotificationsDbContext db) => _db = db;

    public Task<int> CleanAsync(RetentionCutoffs cutoffs, CancellationToken cancellationToken = default)
    {
        var readBefore = cutoffs.ReadNotificationBeforeUtc;
        var unreadBefore = cutoffs.UnreadNotificationBeforeUtc;
        return _db.Notifications
            .Where(n => n.ReadAtUtc < readBefore || (n.ReadAtUtc == null && n.CreatedAtUtc < unreadBefore))
            .ExecuteDeleteAsync(cancellationToken);
    }
}
