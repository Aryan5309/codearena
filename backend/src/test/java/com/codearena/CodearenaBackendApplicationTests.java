package com.codearena;

import com.codearena.service.SubmissionQueueWorker;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@TestPropertySource(properties = {
		"spring.datasource.url=jdbc:h2:mem:codearena_context_test;MODE=MySQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE",
		"spring.datasource.driver-class-name=org.h2.Driver",
		"spring.datasource.username=sa",
		"spring.datasource.password=",
		"spring.flyway.enabled=true",
		"spring.jpa.hibernate.ddl-auto=validate",
		"spring.jpa.database-platform=org.hibernate.dialect.H2Dialect",
		"app.jwt.secret=test-jwt-secret-key-for-codearena-context-loads-32bytes",
		"app.execution.queue.worker-enabled=false"
})
class CodearenaBackendApplicationTests {

	@Autowired(required = false)
	private SubmissionQueueWorker submissionQueueWorker;

	@Test
	void contextLoads() {
		assertThat(submissionQueueWorker).isNull();
	}

}
