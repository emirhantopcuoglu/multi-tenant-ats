using UglyToad.PdfPig.Content;
using UglyToad.PdfPig.Core;
using UglyToad.PdfPig.Graphics.Colors;

namespace Ats.PdfWorker;

// The filled shapes and pictures a letter can sit on or under. PdfPig lists letters and shapes apart, so
// the order they were drawn in is rebuilt from the page's operations, and left unknown when that can't
// be done reliably.
internal sealed class PageLayout
{
    private static readonly HashSet<string> TextShowingOperators = ["Tj", "TJ", "'", "\""];

    // Every one of these ends a path, and PdfPig keeps one PdfPath for each.
    private static readonly HashSet<string> PathEndingOperators = ["f", "F", "f*", "B", "B*", "b", "b*", "S", "s", "n"];

    private readonly List<Shape> _shapes;

    private PageLayout(PdfRectangle pageArea, List<Shape> shapes, List<PdfRectangle> images)
    {
        PageArea = pageArea;
        _shapes = shapes;
        Images = images;
    }

    public PdfRectangle PageArea { get; }

    public IReadOnlyList<PdfRectangle> Images { get; }

    public static PageLayout Of(Page page)
    {
        var textShownBefore = TextShownBeforeEachPath(page);
        var shapes = page.Paths
            .Select((path, index) => (Path: path, Area: path.GetBoundingRectangle(), Index: index))
            .Where(item => item.Path.IsFilled && !item.Path.IsClipping && item.Area is not null)
            .Select(item => new Shape(item.Area!.Value, item.Path.FillColor, textShownBefore?[item.Index]))
            .ToList();
        var images = page.GetImages().Select(image => image.BoundingBox).ToList();

        return new PageLayout(page.CropBox.Bounds, shapes, images);
    }

    // Drawn after the letter and over it, such as a white box on black text.
    public bool IsCoveredLater(int textSequence, PdfPoint point) =>
        _shapes.Any(shape => shape.TextShownBefore >= textSequence && PdfText.Contains(shape.Area, point));

    // The last shape drawn under the letter. Without the order, the smallest one around it is the best guess.
    public IColor? BackgroundOf(int textSequence, PdfPoint point)
    {
        var under = _shapes.Where(shape => PdfText.Contains(shape.Area, point)).ToList();
        if (under.Count == 0)
            return null;

        return under.All(shape => shape.TextShownBefore is not null)
            ? under.LastOrDefault(shape => shape.TextShownBefore < textSequence)?.Fill
            : under.MinBy(shape => shape.Area.Area)!.Fill;
    }

    // For each path, how many text-showing operations came before it. Null when the operations can't be
    // matched to PdfPig's paths, as when a form XObject draws its own: its operations are not in the
    // page's list, but its paths are. Text from a form only makes the counts low, which keeps letters.
    private static int[]? TextShownBeforeEachPath(Page page)
    {
        var textShown = 0;
        var perPath = new List<int>();
        foreach (var operation in page.Operations)
        {
            if (TextShowingOperators.Contains(operation.Operator))
                textShown++;
            else if (PathEndingOperators.Contains(operation.Operator))
                perPath.Add(textShown);
        }

        return perPath.Count == page.Paths.Count ? perPath.ToArray() : null;
    }

    private sealed record Shape(PdfRectangle Area, IColor? Fill, int? TextShownBefore);
}
