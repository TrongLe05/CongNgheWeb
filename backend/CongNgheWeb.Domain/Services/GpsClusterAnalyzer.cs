namespace CongNgheWeb.Domain.Services;

public sealed record GpsSample(Guid RecordId, double Latitude, double Longitude);

public sealed record GpsAnalysisResult(
    Guid RecordId,
    double DistanceToVenueMeters,
    double? DistanceToClusterMeters,
    string Status,
    string? AnomalyReason);

public static class GpsClusterAnalyzer
{
    private const double EarthRadiusMeters = 6_371_000.0;
    public const int MinimumClusterSamples = 5;

    public static double CalculateDistanceMeters(double lat1, double lng1, double lat2, double lng2)
    {
        var dLat = DegreesToRadians(lat2 - lat1);
        var dLng = DegreesToRadians(lng2 - lng1);

        var radLat1 = DegreesToRadians(lat1);
        var radLat2 = DegreesToRadians(lat2);

        var sinHalfLat = Math.Sin(dLat / 2.0);
        var sinHalfLng = Math.Sin(dLng / 2.0);

        var a = sinHalfLat * sinHalfLat +
                Math.Cos(radLat1) * Math.Cos(radLat2) * sinHalfLng * sinHalfLng;
        var clampedA = Math.Clamp(a, 0.0, 1.0);
        var c = 2.0 * Math.Atan2(Math.Sqrt(clampedA), Math.Sqrt(1.0 - clampedA));

        return EarthRadiusMeters * c;
    }

    public static IReadOnlyList<GpsAnalysisResult> AnalyzeCluster(
        IReadOnlyList<GpsSample> samples,
        double venueLat,
        double venueLng,
        double radiusMeters,
        double outlierThresholdMeters = 100)
    {
        if (samples.Count == 0)
        {
            return [];
        }

        var samplesWithVenueDist = samples
            .Select(s => (
                Sample: s,
                DistanceToVenue: Math.Round(CalculateDistanceMeters(s.Latitude, s.Longitude, venueLat, venueLng), 2)))
            .ToList();

        // Only compute cluster median from in-venue samples so out-of-venue spoofers cannot poison the centroid
        var inVenueSamples = samplesWithVenueDist
            .Where(x => x.DistanceToVenue <= radiusMeters)
            .Select(x => x.Sample)
            .ToList();

        double? medianLat = null;
        double? medianLng = null;

        if (inVenueSamples.Count >= MinimumClusterSamples)
        {
            var sortedLats = inVenueSamples.Select(s => s.Latitude).OrderBy(x => x).ToArray();
            var sortedLngs = inVenueSamples.Select(s => s.Longitude).OrderBy(x => x).ToArray();
            medianLat = ComputeMedian(sortedLats);
            medianLng = ComputeMedian(sortedLngs);
        }

        var results = new List<GpsAnalysisResult>(samples.Count);

        foreach (var (sample, distanceToVenue) in samplesWithVenueDist)
        {
            double? distanceToCluster = null;
            if (medianLat.HasValue && medianLng.HasValue)
            {
                distanceToCluster = Math.Round(
                    CalculateDistanceMeters(sample.Latitude, sample.Longitude, medianLat.Value, medianLng.Value),
                    2);
            }

            string status;
            string? anomalyReason;

            if (distanceToVenue > radiusMeters)
            {
                status = "ANOMALY_PENDING";
                anomalyReason = "OUT_OF_VENUE_RADIUS";
            }
            else if (distanceToCluster.HasValue && distanceToCluster.Value > outlierThresholdMeters)
            {
                status = "ANOMALY_PENDING";
                anomalyReason = $"CLUSTER_OUTLIER (>{outlierThresholdMeters:0}m)";
            }
            else
            {
                status = "VALID";
                anomalyReason = null;
            }

            results.Add(new GpsAnalysisResult(
                sample.RecordId,
                distanceToVenue,
                distanceToCluster,
                status,
                anomalyReason));
        }

        return results;
    }

    private static double ComputeMedian(double[] sortedValues)
    {
        var count = sortedValues.Length;
        var mid = count / 2;
        return count % 2 == 1
            ? sortedValues[mid]
            : (sortedValues[mid - 1] + sortedValues[mid]) / 2.0;
    }

    private static double DegreesToRadians(double degrees) => degrees * (Math.PI / 180.0);
}
