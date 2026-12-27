package com.codearena.repository;

import com.codearena.entity.ExecutionProviderState;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ExecutionProviderStateRepository extends JpaRepository<ExecutionProviderState, String> {

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("SELECT s FROM ExecutionProviderState s WHERE s.providerName = :providerName")
	Optional<ExecutionProviderState> findByProviderNameForUpdate(@Param("providerName") String providerName);
}
