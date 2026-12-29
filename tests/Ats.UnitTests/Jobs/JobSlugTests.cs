using System.Text.RegularExpressions;
using Ats.Modules.Jobs.Domain;

namespace Ats.UnitTests.Jobs;

public class JobSlugTests
{
    private const string Suffix = "-[0-9a-f]{8}$";

    [Theory]
    [InlineData("Kıdemli Backend Geliştirici (.NET)", "kidemli-backend-gelistirici-net")]
    [InlineData("Çağrı Merkezi Şefi, İstanbul", "cagri-merkezi-sefi-istanbul")]
    [InlineData("Öğün Üretim Uzmanı", "ogun-uretim-uzmani")]
    [InlineData("  Product   Designer -- Café  ", "product-designer-cafe")]
    public void the_slug_should_spell_the_title_in_plain_letters(string title, string readable)
    {
        var slug = CreateJob(title).Slug;

        Assert.Matches($"^{Regex.Escape(readable)}{Suffix}", slug);
    }

    [Fact]
    public void a_title_with_no_latin_letters_should_still_get_a_slug()
    {
        var slug = CreateJob("Инженер").Slug;

        Assert.Matches($"^job{Suffix}", slug);
    }

    [Fact]
    public void two_jobs_with_the_same_title_should_get_different_slugs()
    {
        Assert.NotEqual(CreateJob("Veri Mühendisi").Slug, CreateJob("Veri Mühendisi").Slug);
    }

    private static Job CreateJob(string title) =>
        Job.Create(
            title, "Description", "Engineering", "İstanbul", "Türkiye",
            EmploymentType.FullTime, ExperienceLevel.Mid, WorkArrangement.Hybrid,
            salaryRange: null, createdBy: Guid.NewGuid());
}
