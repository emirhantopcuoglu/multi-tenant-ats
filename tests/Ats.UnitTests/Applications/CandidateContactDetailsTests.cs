using Ats.Modules.Applications.Domain;

namespace Ats.UnitTests.Applications;

// A returning candidate's phone is updated; a blank field means "nothing new", not "clear it".
public class CandidateContactDetailsTests
{
    [Fact]
    public void A_new_phone_should_replace_the_stored_one()
    {
        var candidate = Candidate.Create("ada@acme.test", "Ada", "Applicant", "+90 555 000 0000");

        candidate.UpdatePhone("+90 555 111 2222");

        Assert.Equal("+90 555 111 2222", candidate.Phone);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void A_blank_field_should_leave_the_stored_value_alone(string? blank)
    {
        // An empty optional field can't be told apart from a deliberate clear, and wiping a working number
        // is the worse mistake.
        var candidate = Candidate.Create("ada@acme.test", "Ada", "Applicant", "+90 555 000 0000");

        candidate.UpdatePhone(blank);

        Assert.Equal("+90 555 000 0000", candidate.Phone);
    }

    [Fact]
    public void A_first_value_should_fill_a_phone_that_was_never_set()
    {
        var candidate = Candidate.Create("ada@acme.test", "Ada", "Applicant");

        candidate.UpdatePhone("+90 555 111 2222");

        Assert.Equal("+90 555 111 2222", candidate.Phone);
    }

    [Fact]
    public void Surrounding_whitespace_should_be_trimmed_like_it_is_on_create()
    {
        var candidate = Candidate.Create("ada@acme.test", "Ada", "Applicant");

        candidate.UpdatePhone("  +90 555 111 2222  ");

        Assert.Equal("+90 555 111 2222", candidate.Phone);
    }
}
