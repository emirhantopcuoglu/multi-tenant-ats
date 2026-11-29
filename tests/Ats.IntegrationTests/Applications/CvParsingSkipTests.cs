using System.Text;
using Ats.IntegrationTests.Shared;
using Ats.Modules.Applications.Application;
using Ats.Modules.Applications.Infrastructure;
using Ats.Shared.Contracts.Applications;
using Ats.Shared.Contracts.Jobs;
using Ats.Shared.Infrastructure;
using Ats.Shared.Kernel;
using MassTransit;
using MassTransit.Testing;
using Microsoft.Extensions.DependencyInjection;

namespace Ats.IntegrationTests.Applications;

// In-memory bus, no containers.
public sealed class CvParsingSkipTests
{
    // A scanned CV, or one whose every line was hidden text: nothing is left to send to the LLM, and a
    // retry would find nothing either.
    [Fact]
    public async Task a_cv_with_no_text_left_should_be_skipped_without_asking_the_llm_or_failing()
    {
        var parser = new CountingCvParser();
        var results = new CountingCvParseResultRepository();
        await using var provider = new ServiceCollection()
            .AddLogging()
            .AddSingleton<IFileStorage>(new RecordingFileStorage { DownloadContent = Encoding.ASCII.GetBytes("%PDF-1.4") })
            .AddSingleton<IPdfTextExtractor>(new FixedPdfTextExtractor(" \n\n "))
            .AddSingleton<IDocxTextExtractor, DocxTextExtractor>()
            .AddSingleton<ICvParser>(parser)
            .AddSingleton<ICvParseResultRepository>(results)
            .AddSingleton<IJobDirectory>(new FakeJobDirectory(null))
            .AddMassTransitTestHarness(bus => bus.AddConsumer<CvParsingConsumer, CvParsingConsumerDefinition>())
            .BuildServiceProvider(true);
        var harness = provider.GetRequiredService<ITestHarness>();
        await harness.Start();

        await harness.Bus.Publish(new CvParseRequestedIntegrationEvent(
            Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), "scanned-cv.pdf", Guid.NewGuid()));

        Assert.True(await harness.GetConsumerHarness<CvParsingConsumer>().Consumed.Any<CvParseRequestedIntegrationEvent>());
        Assert.False(await harness.Published.Any<Fault<CvParseRequestedIntegrationEvent>>());
        Assert.Equal(0, parser.Calls);
        Assert.Equal(0, results.Saves);
    }

    private sealed class FixedPdfTextExtractor(string text) : IPdfTextExtractor
    {
        public Task<string> ExtractAsync(byte[] pdfBytes, CancellationToken cancellationToken = default) =>
            Task.FromResult(text);
    }

    private sealed class CountingCvParser : ICvParser
    {
        public int Calls { get; private set; }

        public Task<CvParseResult> ParseAsync(
            string cvText, string jobDescription, CancellationToken cancellationToken = default)
        {
            Calls++;
            return Task.FromResult(new CvParseResult([], 0, [], [], CvJobFitRating.Weak, "", [], []));
        }
    }

    private sealed class CountingCvParseResultRepository : ICvParseResultRepository
    {
        public int Saves { get; private set; }

        public Task SaveAsync(
            Guid tenantId, Guid applicationId, CvParseResult result, DateTime parsedAtUtc,
            CancellationToken cancellationToken = default)
        {
            Saves++;
            return Task.CompletedTask;
        }

        public Task<StoredCvParseResult?> GetByApplicationAsync(
            Guid applicationId, CancellationToken cancellationToken = default) =>
            Task.FromResult<StoredCvParseResult?>(null);

        public Task DeleteAsync(
            Guid tenantId, IReadOnlyCollection<Guid> applicationIds, CancellationToken cancellationToken = default) =>
            Task.CompletedTask;
    }
}
