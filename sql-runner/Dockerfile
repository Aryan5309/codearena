# syntax=docker/dockerfile:1

# ==========================================
# Build Stage: Compile Standalone sql-runner
# ==========================================
FROM maven:3.9-eclipse-temurin-21-alpine AS build
WORKDIR /workspace

COPY pom.xml ./
RUN mvn -B -q dependency:resolve

COPY src ./src
RUN mvn -B clean package -DskipTests

# ==========================================
# Runtime Stage: Minimal Non-Root JRE 21 Container
# ==========================================
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

RUN addgroup -g 10001 -S sqlrunner && adduser -u 10001 -S sqlrunner -G sqlrunner

COPY --from=build /workspace/target/codearena-sql-runner-*.jar app.jar
RUN chown 10001:10001 /app/app.jar

USER 10001:10001

ENV JAVA_OPTS="-XX:+UseContainerSupport -XX:MaxRAMPercentage=65.0 -XX:+UseG1GC -XX:+ExitOnOutOfMemoryError"

EXPOSE 8081

# Loads Docker secret file into SQL_RUNNER_INTERNAL_TOKEN without exposing it in docker-compose env.
ENTRYPOINT ["sh", "-c", "if [ -n \"$SQL_RUNNER_INTERNAL_TOKEN_FILE\" ] && [ -f \"$SQL_RUNNER_INTERNAL_TOKEN_FILE\" ]; then export SQL_RUNNER_INTERNAL_TOKEN=\"$(cat \"$SQL_RUNNER_INTERNAL_TOKEN_FILE\")\"; fi; exec java $JAVA_OPTS -jar /app/app.jar"]
