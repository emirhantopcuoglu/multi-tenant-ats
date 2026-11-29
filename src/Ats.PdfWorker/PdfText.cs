using System.Text;
using UglyToad.PdfPig;
using UglyToad.PdfPig.Content;
using UglyToad.PdfPig.Core;
using UglyToad.PdfPig.Graphics.Colors;

namespace Ats.PdfWorker;

// Text a reader of the CV can't see is left out, so hidden keywords or instructions never reach the LLM.
// When in doubt a letter is kept: dropping real CV text is the worse mistake.
public static class PdfText
{
    // Word's smallest size is 1 pt, and its PDF export writes that as 0.96.
    private const double MinReadablePointSize = 2;

    // Colours this close look the same to a reader: #F2F2F2 text on white, for one.
    private const double IndistinguishableDifference = 0.05;

    private static readonly double[] GradientSamples = [0, 0.25, 0.5, 0.75, 1];

    public static string Extract(byte[] pdfBytes)
    {
        using var document = PdfDocument.Open(pdfBytes);

        var builder = new StringBuilder();
        foreach (var page in document.GetPages())
        {
            var layout = PageLayout.Of(page);
            foreach (var letter in page.Letters)
            {
                if (IsVisible(letter, layout))
                    builder.Append(letter.Value);
            }

            builder.AppendLine();
        }

        return builder.ToString();
    }

    private static bool IsVisible(Letter letter, PageLayout layout)
    {
        if (letter.RenderingMode is TextRenderingMode.Neither or TextRenderingMode.NeitherClip
            || letter.PointSize < MinReadablePointSize
            || !Contains(layout.PageArea, letter.StartBaseLine))
        {
            return false;
        }

        var point = letter.BoundingBox.Centroid;
        if (layout.IsCoveredLater(letter.TextSequence, point))
            return false;

        // A picture's colours are unknown, so anything on one counts as seen.
        if (layout.Images.Any(image => Contains(image, point)))
            return true;

        return !LooksTheSame(letter.Color, layout.BackgroundOf(letter.TextSequence, point));
    }

    // Null background means the bare page, which is white.
    private static bool LooksTheSame(IColor? letterColor, IColor? background)
    {
        if (letterColor is null or PatternColor)
            return false;

        var letter = letterColor.ToRGBValues();
        return background switch
        {
            null => Indistinguishable(letter, (1, 1, 1)),
            ShadingPatternColor gradient => GradientColors(gradient.Shading)?.All(c => Indistinguishable(letter, c)) ?? false,
            PatternColor => false,
            _ => Indistinguishable(letter, background.ToRGBValues())
        };
    }

    // A few points along the gradient: text is hidden on it only if it matches all of them.
    private static List<(double R, double G, double B)>? GradientColors(Shading shading)
    {
        var domain = shading switch
        {
            AxialShading axial => axial.Domain,
            RadialShading radial => radial.Domain,
            _ => null
        };
        if (domain is not [var start, var end])
            return null;

        // A broken shading function must not fail the whole CV; the text is kept instead.
        try
        {
            return GradientSamples
                .Select(t => shading.ColorSpace.GetColor(shading.Eval(start + (t * (end - start)))).ToRGBValues())
                .ToList();
        }
        catch (Exception exception) when (exception is not OutOfMemoryException)
        {
            return null;
        }
    }

    private static bool Indistinguishable((double R, double G, double B) a, (double R, double G, double B) b) =>
        Math.Abs(a.R - b.R) <= IndistinguishableDifference
        && Math.Abs(a.G - b.G) <= IndistinguishableDifference
        && Math.Abs(a.B - b.B) <= IndistinguishableDifference;

    internal static bool Contains(PdfRectangle area, PdfPoint point) =>
        point.X >= area.Left && point.X <= area.Right && point.Y >= area.Bottom && point.Y <= area.Top;
}
