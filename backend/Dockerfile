# Stage 1: Build
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY CongNgheWeb.Domain/CongNgheWeb.Domain.csproj CongNgheWeb.Domain/
COPY CongNgheWeb.Application/CongNgheWeb.Application.csproj CongNgheWeb.Application/
COPY CongNgheWeb.Infrastructure/CongNgheWeb.Infrastructure.csproj CongNgheWeb.Infrastructure/
COPY CongNgheWeb.API/CongNgheWeb.API.csproj CongNgheWeb.API/

RUN dotnet restore CongNgheWeb.API/CongNgheWeb.API.csproj

COPY CongNgheWeb.Domain/ CongNgheWeb.Domain/
COPY CongNgheWeb.Application/ CongNgheWeb.Application/
COPY CongNgheWeb.Infrastructure/ CongNgheWeb.Infrastructure/
COPY CongNgheWeb.API/ CongNgheWeb.API/

RUN dotnet publish CongNgheWeb.API/CongNgheWeb.API.csproj -c Release -o /app/publish /p:UseAppHost=false

# Stage 2: Runtime
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

COPY --from=build /app/publish .

ENV PORT=8080
EXPOSE 8080

ENTRYPOINT ["sh", "-c", "ASPNETCORE_URLS=http://+:${PORT:-8080} exec dotnet CongNgheWeb.API.dll"]
