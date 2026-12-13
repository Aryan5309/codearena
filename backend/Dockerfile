# syntax=docker/dockerfile:1

# ==========================================
# Build Stage: Compile & Package Spring Boot JAR
# ==========================================
FROM maven:3.9-eclipse-temurin-21-alpine AS build
WORKDIR /workspace

# Copy pom.xml first to leverage Docker dependency layer caching
COPY pom.xml ./
RUN mvn -B -q dependency:resolve

COPY src ./src
RUN mvn -B clean package -DskipTests

# ==========================================
# Runtime Stage: Minimal Non-Root JRE 21 Container (Render 512 MB safe)
# ==========================================
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

RUN addgroup -S codearena && adduser -S codearena -G codearena

COPY --from=build /workspace/target/codearena-backend-*.jar app.jar
RUN chown codearena:codearena /app/app.jar

USER codearena

# Container-aware JVM memory limits tailored for 512 MB free PaaS containers
ENV JAVA_OPTS="-XX:+UseContainerSupport -XX:MaxRAMPercentage=65.0 -XX:+UseG1GC -XX:+ExitOnOutOfMemoryError"

EXPOSE 8080

# Spring Boot binds to $PORT (Render) -> $SERVER_PORT -> 8080 via application.properties
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]
