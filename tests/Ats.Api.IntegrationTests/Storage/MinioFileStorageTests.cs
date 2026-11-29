using System.Text;
using Ats.Api.IntegrationTests.Infrastructure;
using Ats.Shared.Kernel;
using Microsoft.Extensions.DependencyInjection;

namespace Ats.Api.IntegrationTests.Storage;

// Against a real MinIO server, so a client upgrade that changes how these calls behave fails here.
[Collection(ApiTestCollection.Name)]
public sealed class MinioFileStorageTests
{
    private static readonly byte[] Cv = Encoding.UTF8.GetBytes("%PDF-1.4 Deniz Aksoy, backend developer");

    private readonly AtsApiFactory _factory;

    public MinioFileStorageTests(AtsApiFactory factory) => _factory = factory;

    [Fact]
    public async Task a_stored_file_should_be_copied_listed_downloaded_and_deleted()
    {
        using var scope = _factory.Services.CreateScope();
        var storage = scope.ServiceProvider.GetRequiredService<IFileStorage>();
        var prefix = $"storage-tests/{Guid.NewGuid():N}";
        var source = $"{prefix}/account-cv.pdf";
        var copy = $"{prefix}/application-cv.pdf";

        await storage.UploadAsync(source, new MemoryStream(Cv), Cv.Length, "application/pdf");
        await storage.CopyAsync(source, copy);

        Assert.Equal(Cv, await storage.DownloadAsync(copy));
        Assert.Equal([source, copy], await KeysUnderAsync(storage, prefix));

        await storage.DeleteAsync(source);

        Assert.Equal([copy], await KeysUnderAsync(storage, prefix));
        Assert.Equal(Cv, await storage.DownloadAsync(copy));
    }

    // The link is opened by the browser, so it has to work without the API's credentials.
    [Fact]
    public async Task a_presigned_link_should_serve_the_file_without_credentials()
    {
        using var scope = _factory.Services.CreateScope();
        var storage = scope.ServiceProvider.GetRequiredService<IFileStorage>();
        var key = $"storage-tests/{Guid.NewGuid():N}/cv.pdf";
        await storage.UploadAsync(key, new MemoryStream(Cv), Cv.Length, "application/pdf");

        var url = await storage.GetPresignedDownloadUrlAsync(key, TimeSpan.FromMinutes(1));
        using var http = new HttpClient();

        Assert.Equal(Cv, await http.GetByteArrayAsync(url));
    }

    private static async Task<List<string>> KeysUnderAsync(IFileStorage storage, string prefix)
    {
        var keys = new List<string>();
        await foreach (var file in storage.ListAsync())
        {
            if (file.Key.StartsWith(prefix, StringComparison.Ordinal))
                keys.Add(file.Key);
        }

        return keys.Order(StringComparer.Ordinal).ToList();
    }
}
