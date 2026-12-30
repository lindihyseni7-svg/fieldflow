FROM node:22-alpine AS web
WORKDIR /app
COPY app/package.json app/package-lock.json ./
RUN npm ci --ignore-scripts
COPY app .
RUN CI=1 EXPO_NO_TELEMETRY=1 npx expo export --platform web --output-dir /static

FROM mcr.microsoft.com/dotnet/sdk:10.0-alpine AS api
WORKDIR /server
COPY server/FieldFlow.Api/FieldFlow.Api.csproj FieldFlow.Api/
RUN dotnet restore FieldFlow.Api
COPY server/FieldFlow.Api FieldFlow.Api
RUN dotnet publish FieldFlow.Api -c Release --no-restore -o /out

FROM mcr.microsoft.com/dotnet/aspnet:10.0-alpine
WORKDIR /app
COPY --from=api /out .
# Not before "publish", which leaves out the fonts because Expo puts them into a folder called "node_modules".
COPY --from=web /static wwwroot
RUN apk add --no-cache krb5-libs
USER $APP_UID
EXPOSE 8080
ENTRYPOINT ["dotnet", "FieldFlow.Api.dll"]
