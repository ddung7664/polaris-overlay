using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
using System.Xml.Linq;
using Microsoft.Extensions.Options;

var builder = WebApplication.CreateBuilder(args);
builder.Services.Configure<PolarisUpdateOptions>(
    builder.Configuration.GetSection("PolarisUpdate"));
builder.Services.AddSingleton<ReleaseCatalog>();

var app = builder.Build();

var safeSegmentRegex = new Regex("^[A-Za-z0-9._-]+$", RegexOptions.Compiled);
var safeVersionRegex = new Regex("^v[0-9A-Za-z._-]+$", RegexOptions.Compiled);
var safeMarFileRegex = new Regex("^[A-Za-z0-9._-]+\\.mar$", RegexOptions.Compiled);
var safeBuildIdRegex = new Regex("^[0-9]{8,20}$", RegexOptions.Compiled);

app.MapGet("/health", (ReleaseCatalog catalog, IOptions<PolarisUpdateOptions> opts) =>
{
    var storageExists = Directory.Exists(opts.Value.StorageRoot);
    var latest = catalog.GetLatest("WINNT_x86_64-msvc");
    return Results.Ok(new
    {
        status = storageExists ? "ok" : "degraded",
        storageMounted = storageExists,
        latestVersion = latest?.DisplayVersion,
        latestBuildId = latest?.BuildId
    });
});

app.MapGet("/update/{channel}/{target}/{buildId}/update.xml", (
    string channel,
    string target,
    string buildId,
    HttpResponse response,
    ReleaseCatalog catalog,
    IOptions<PolarisUpdateOptions> opts) =>
{
    response.Headers.CacheControl = "no-cache, max-age=60";

    if (!string.Equals(channel, opts.Value.AllowedChannel, StringComparison.OrdinalIgnoreCase) ||
        !safeSegmentRegex.IsMatch(target) ||
        !safeBuildIdRegex.IsMatch(buildId))
    {
        return EmptyUpdatesXml();
    }

    var latest = catalog.GetLatest(target);
    if (latest is null ||
        !safeSegmentRegex.IsMatch(latest.DisplayVersion) ||
        latest.DisplayVersion.Contains("..", StringComparison.Ordinal) ||
        string.CompareOrdinal(buildId, latest.BuildId) >= 0)
    {
        return EmptyUpdatesXml();
    }

    var baseUrl = opts.Value.PublicBaseUrl.TrimEnd('/');
    var ghBase = $"https://github.com/{opts.Value.GitHubRepo}/releases/download/v{latest.DisplayVersion}";

    var updateEl = new XElement("update",
        new XAttribute("type", latest.Type ?? "minor"),
        new XAttribute("displayVersion", latest.DisplayVersion),
        new XAttribute("appVersion", latest.AppVersion),
        new XAttribute("platformVersion", latest.PlatformVersion ?? latest.AppVersion),
        new XAttribute("buildID", latest.BuildId));

    if (!string.IsNullOrWhiteSpace(latest.DetailsUrl))
    {
        updateEl.Add(new XAttribute("detailsURL", latest.DetailsUrl));
    }

    var partial = latest.Partials?.FirstOrDefault(p =>
        string.Equals(p.FromBuildId, buildId, StringComparison.Ordinal));
    if (partial is not null && safeSegmentRegex.IsMatch(partial.FileName))
    {
        updateEl.Add(BuildPatchElement(
            type: "partial",
            primaryUrl: $"{baseUrl}/files/v{latest.DisplayVersion}/{partial.FileName}",
            fallbackUrl: $"{ghBase}/{partial.FileName}",
            hashValue: partial.Sha512,
            size: partial.Size));
    }

    if (latest.Complete is not null && safeSegmentRegex.IsMatch(latest.Complete.FileName))
    {
        updateEl.Add(BuildPatchElement(
            type: "complete",
            primaryUrl: $"{baseUrl}/files/v{latest.DisplayVersion}/{latest.Complete.FileName}",
            fallbackUrl: $"{ghBase}/{latest.Complete.FileName}",
            hashValue: latest.Complete.Sha512,
            size: latest.Complete.Size));
    }

    if (!updateEl.Elements("patch").Any())
    {
        return EmptyUpdatesXml();
    }

    var doc = new XDocument(
        new XDeclaration("1.0", "utf-8", null),
        new XElement("updates", updateEl));

    return Results.Text(doc.ToString(SaveOptions.DisableFormatting), "application/xml; charset=utf-8");
});

app.MapMethods("/files/{version}/{filename}", new[] { "GET", "HEAD" }, (
    string version,
    string filename,
    HttpResponse response,
    IOptions<PolarisUpdateOptions> opts) =>
{
    if (!safeVersionRegex.IsMatch(version) ||
        !safeMarFileRegex.IsMatch(filename) ||
        version.Contains("..", StringComparison.Ordinal) ||
        filename.Contains("..", StringComparison.Ordinal))
    {
        return Results.BadRequest();
    }

    var rootFull = Path.GetFullPath(opts.Value.StorageRoot)
        .TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
    var requestedFull = Path.GetFullPath(Path.Combine(rootFull, version, filename));
    if (!requestedFull.StartsWith(rootFull + Path.DirectorySeparatorChar, StringComparison.Ordinal))
    {
        return Results.BadRequest();
    }

    if (!File.Exists(requestedFull))
    {
        return Results.NotFound();
    }

    if (opts.Value.UseNginxXAccel)
    {
        var prefix = opts.Value.NginxXAccelPrefix.TrimEnd('/');
        response.Headers["X-Accel-Redirect"] = $"{prefix}/{version}/{filename}";
        return Results.Empty;
    }

    response.Headers.CacheControl = "public, max-age=31536000, immutable";
    return Results.File(requestedFull, "application/octet-stream", enableRangeProcessing: true);
});

app.Run();

static IResult EmptyUpdatesXml() =>
    Results.Text("<?xml version=\"1.0\" encoding=\"utf-8\"?><updates/>", "application/xml; charset=utf-8");

static XElement BuildPatchElement(
    string type,
    string primaryUrl,
    string fallbackUrl,
    string hashValue,
    long size) =>
    new("patch",
        new XAttribute("type", type),
        new XAttribute("URL", primaryUrl),
        new XAttribute("fallbackURL", fallbackUrl),
        new XAttribute("hashFunction", "sha512"),
        new XAttribute("hashValue", hashValue),
        new XAttribute("size", size));

public sealed class PolarisUpdateOptions
{
    public string StorageRoot { get; set; } = "/mnt/xpenology-polaris-releases";
    public string PublicBaseUrl { get; set; } = "https://updates.arenstudio.net";
    public string GitHubRepo { get; set; } = "ddung7664/polaris-overlay";
    public bool UseNginxXAccel { get; set; } = true;
    public string NginxXAccelPrefix { get; set; } = "/_xpenology_files";
    public string AllowedChannel { get; set; } = "release";
}

public sealed class ReleaseCatalog
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNameCaseInsensitive = true
    };

    private readonly string _metadataPath;
    private readonly object _gate = new();
    private DateTime _lastWriteUtc = DateTime.MinValue;
    private ReleaseManifest _cached = new();

    public ReleaseCatalog(IOptions<PolarisUpdateOptions> opts)
    {
        _metadataPath = Path.Combine(opts.Value.StorageRoot, "metadata", "releases.json");
    }

    public ReleaseEntry? GetLatest(string target)
    {
        var manifest = LoadIfChanged();
        var normalized = target.EndsWith("-x64", StringComparison.OrdinalIgnoreCase)
            ? target[..^4]
            : target;
        return manifest.Releases
            .Where(r =>
                string.Equals(r.Target, target, StringComparison.OrdinalIgnoreCase) ||
                string.Equals(r.Target, normalized, StringComparison.OrdinalIgnoreCase))
            .OrderByDescending(r => r.BuildId, StringComparer.Ordinal)
            .FirstOrDefault();
    }

    private ReleaseManifest LoadIfChanged()
    {
        if (!File.Exists(_metadataPath))
        {
            return _cached;
        }

        var writeTime = File.GetLastWriteTimeUtc(_metadataPath);
        if (writeTime <= _lastWriteUtc)
        {
            return _cached;
        }

        lock (_gate)
        {
            writeTime = File.GetLastWriteTimeUtc(_metadataPath);
            if (writeTime <= _lastWriteUtc)
            {
                return _cached;
            }
            try
            {
                var json = File.ReadAllText(_metadataPath);
                var parsed = JsonSerializer.Deserialize<ReleaseManifest>(json, JsonOpts);
                if (parsed is not null)
                {
                    _cached = parsed;
                    _lastWriteUtc = writeTime;
                }
            }
            catch
            {
                // Keep last known good manifest on transient write/parse race.
            }
        }
        return _cached;
    }
}

public sealed class ReleaseManifest
{
    [JsonPropertyName("releases")]
    public List<ReleaseEntry> Releases { get; set; } = new();
}

public sealed class ReleaseEntry
{
    [JsonPropertyName("target")]
    public string Target { get; set; } = "WINNT_x86_64-msvc";
    [JsonPropertyName("displayVersion")]
    public string DisplayVersion { get; set; } = "";
    [JsonPropertyName("appVersion")]
    public string AppVersion { get; set; } = "";
    [JsonPropertyName("platformVersion")]
    public string? PlatformVersion { get; set; }
    [JsonPropertyName("buildID")]
    public string BuildId { get; set; } = "";
    [JsonPropertyName("type")]
    public string? Type { get; set; }
    [JsonPropertyName("detailsURL")]
    public string? DetailsUrl { get; set; }
    [JsonPropertyName("complete")]
    public MarArtifact? Complete { get; set; }
    [JsonPropertyName("partials")]
    public List<PartialMarArtifact>? Partials { get; set; }
}

public class MarArtifact
{
    [JsonPropertyName("fileName")]
    public string FileName { get; set; } = "";
    [JsonPropertyName("sha512")]
    public string Sha512 { get; set; } = "";
    [JsonPropertyName("size")]
    public long Size { get; set; }
}

public sealed class PartialMarArtifact : MarArtifact
{
    [JsonPropertyName("fromBuildId")]
    public string FromBuildId { get; set; } = "";
}
