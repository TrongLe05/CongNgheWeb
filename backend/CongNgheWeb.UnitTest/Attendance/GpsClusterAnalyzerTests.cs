using CongNgheWeb.Domain.Services;

namespace CongNgheWeb.UnitTest.Attendance;

public sealed class GpsClusterAnalyzerTests
{
    private const double VenueLat = 10.456800;
    private const double VenueLng = 105.634600;

    [Fact]
    public void CalculateDistanceMeters_SamePoint_ReturnsZero()
    {
        var distance = GpsClusterAnalyzer.CalculateDistanceMeters(VenueLat, VenueLng, VenueLat, VenueLng);

        Assert.Equal(0, distance, precision: 6);
    }

    [Fact]
    public void CalculateDistanceMeters_KnownCoordinates_MatchesHaversineWithinTolerance()
    {
        // ~111.195 km per degree of latitude
        var distance = GpsClusterAnalyzer.CalculateDistanceMeters(10.0, 105.0, 11.0, 105.0);

        Assert.InRange(distance, 111_000, 111_400);
    }

    [Fact]
    public void AnalyzeCluster_TwentyValidStudentsNearVenue_AllValid()
    {
        var samples = Enumerable.Range(0, 20)
            .Select(i => new GpsSample(
                Guid.NewGuid(),
                VenueLat + (i % 5) * 0.00004,
                VenueLng + (i / 5) * 0.00004))
            .ToList();

        var results = GpsClusterAnalyzer.AnalyzeCluster(samples, VenueLat, VenueLng, radiusMeters: 100);

        Assert.Equal(20, results.Count);
        Assert.All(results, r =>
        {
            Assert.Equal("VALID", r.Status);
            Assert.Null(r.AnomalyReason);
            Assert.True(r.DistanceToVenueMeters <= 100);
            Assert.NotNull(r.DistanceToClusterMeters);
            Assert.True(r.DistanceToClusterMeters <= 100);
        });
    }

    [Fact]
    public void AnalyzeCluster_StudentOutsideVenueRadius_FlaggedOutOfVenueRadius()
    {
        var samples = new List<GpsSample>();
        for (var i = 0; i < 6; i++)
        {
            samples.Add(new GpsSample(Guid.NewGuid(), VenueLat, VenueLng));
        }

        // ~180m north of venue (0.00162 deg lat ~ 180m)
        var farId = Guid.NewGuid();
        samples.Add(new GpsSample(farId, VenueLat + 0.00162, VenueLng));

        var results = GpsClusterAnalyzer.AnalyzeCluster(samples, VenueLat, VenueLng, radiusMeters: 100);
        var farResult = results.Single(r => r.RecordId == farId);

        Assert.Equal("ANOMALY_PENDING", farResult.Status);
        Assert.Equal("OUT_OF_VENUE_RADIUS", farResult.AnomalyReason);
        Assert.True(farResult.DistanceToVenueMeters > 100);
    }

    [Fact]
    public void AnalyzeCluster_TwoFarFakePoints50KmAway_DoNotSkewMedianCentroidOf50RealStudents()
    {
        var realIds = new List<Guid>();
        var samples = new List<GpsSample>();
        for (var i = 0; i < 50; i++)
        {
            var id = Guid.NewGuid();
            realIds.Add(id);
            samples.Add(new GpsSample(id, VenueLat + (i % 5) * 0.00002, VenueLng + (i % 4) * 0.00002));
        }

        var fake1 = Guid.NewGuid();
        var fake2 = Guid.NewGuid();
        // ~50km away (~0.45 deg latitude)
        samples.Add(new GpsSample(fake1, VenueLat + 0.45, VenueLng + 0.45));
        samples.Add(new GpsSample(fake2, VenueLat + 0.46, VenueLng + 0.44));

        var results = GpsClusterAnalyzer.AnalyzeCluster(samples, VenueLat, VenueLng, radiusMeters: 100);

        foreach (var realId in realIds)
        {
            var realResult = results.Single(r => r.RecordId == realId);
            Assert.Equal("VALID", realResult.Status);
            Assert.True(realResult.DistanceToClusterMeters < 30);
        }

        Assert.Equal("ANOMALY_PENDING", results.Single(r => r.RecordId == fake1).Status);
        Assert.Equal("ANOMALY_PENDING", results.Single(r => r.RecordId == fake2).Status);
    }

    [Fact]
    public void AnalyzeCluster_OutlierOver100mFromClusterInsideWideVenueRadius_FlaggedClusterOutlier()
    {
        var samples = new List<GpsSample>();
        for (var i = 0; i < 50; i++)
        {
            samples.Add(new GpsSample(Guid.NewGuid(), VenueLat, VenueLng));
        }

        // ~135m north of cluster, still inside 200m venue radius
        var outlierId = Guid.NewGuid();
        samples.Add(new GpsSample(outlierId, VenueLat + 0.00122, VenueLng));

        var results = GpsClusterAnalyzer.AnalyzeCluster(samples, VenueLat, VenueLng, radiusMeters: 200, outlierThresholdMeters: 100);
        var outlier = results.Single(r => r.RecordId == outlierId);

        Assert.Equal("ANOMALY_PENDING", outlier.Status);
        Assert.Equal("CLUSTER_OUTLIER (>100m)", outlier.AnomalyReason);
        Assert.True(outlier.DistanceToVenueMeters <= 200);
        Assert.True(outlier.DistanceToClusterMeters > 100);
    }

    [Fact]
    public void AnalyzeCluster_FewerThanFiveSamples_SkipsClusterOutlierCheckAndOnlyChecksVenueRadius()
    {
        var earlySpooferId = Guid.NewGuid();
        var samples = new List<GpsSample>
        {
            new(earlySpooferId, VenueLat + 0.00122, VenueLng), // ~135m from venue, inside 200m radius
            new(Guid.NewGuid(), VenueLat, VenueLng),
            new(Guid.NewGuid(), VenueLat, VenueLng)
        };

        var results = GpsClusterAnalyzer.AnalyzeCluster(samples, VenueLat, VenueLng, radiusMeters: 200, outlierThresholdMeters: 100);
        var earlySpoofer = results.Single(r => r.RecordId == earlySpooferId);

        Assert.Equal("VALID", earlySpoofer.Status);
        Assert.Null(earlySpoofer.AnomalyReason);
        Assert.Null(earlySpoofer.DistanceToClusterMeters);
    }
}
