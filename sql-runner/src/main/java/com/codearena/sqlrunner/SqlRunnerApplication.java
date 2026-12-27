package com.codearena.sqlrunner;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

/**
 * Standalone isolated SQL runner service foundation (Stage 19.2B).
 * Holds zero TiDB dependencies, zero credentials, and fails closed until a real sandbox is wired.
 */
@SpringBootApplication
@ConfigurationPropertiesScan
public class SqlRunnerApplication {

	public static void main(String[] args) {
		SpringApplication.run(SqlRunnerApplication.class, args);
	}
}
