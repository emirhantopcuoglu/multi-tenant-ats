namespace Ats.Modules.Applications.Application;

// Runs in the database only. EF can't translate Enumerable.Append inside an ExecuteUpdate; the context
// maps this to Postgres' array_append.
public static class PostgresArray
{
    public static DateTime[] Append(DateTime[] times, DateTime time) =>
        throw new NotSupportedException("Only usable inside a database query.");
}
