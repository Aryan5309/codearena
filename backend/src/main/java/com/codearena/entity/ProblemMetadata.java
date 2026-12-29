package com.codearena.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import java.time.Instant;

/**
 * Structured provenance, preparation-track, complexity, and editorial metadata for a {@link Problem}.
 * Mapped to the additive V14 {@code problem_metadata} table.
 * Reference solutions are intentionally NEVER stored in this entity or table.
 */
@Entity
@Table(name = "problem_metadata")
public class ProblemMetadata {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@OneToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "problem_id", nullable = false, unique = true)
	private Problem problem;

	@Column(name = "stable_key", nullable = false, unique = true, length = 120)
	private String stableKey;

	@Column(name = "pack_id", nullable = false, length = 60)
	private String packId;

	@Column(name = "challenge_type", nullable = false, length = 30)
	private String challengeType = "CODING";

	@Column(name = "topic_label", length = 100)
	private String topicLabel;

	@Column(name = "subtopic", length = 120)
	private String subtopic;

	@Column(name = "prep_tags", nullable = false, length = 200)
	private String prepTags = "";

	@Column(name = "provenance_type", nullable = false, length = 40)
	private String provenanceType;

	@Column(name = "provenance_label", nullable = false, length = 140)
	private String provenanceLabel;

	@Column(name = "source_name", length = 180)
	private String sourceName;

	@Column(name = "source_url", length = 500)
	private String sourceUrl;

	@Column(name = "beu_semester")
	private Integer beuSemester;

	@Column(name = "beu_subject_code", length = 30)
	private String beuSubjectCode;

	@Column(name = "beu_exam_year")
	private Integer beuExamYear;

	@Column(name = "beu_question_no", length = 40)
	private String beuQuestionNo;

	@Column(name = "gate_topic", length = 140)
	private String gateTopic;

	@Column(name = "gate_exam_year")
	private Integer gateExamYear;

	@Column(name = "gate_question_no", length = 40)
	private String gateQuestionNo;

	@Column(name = "gate_classification", length = 40)
	private String gateClassification;

	@Column(name = "algorithmic_concept", length = 180)
	private String algorithmicConcept;

	@Column(name = "interview_patterns", length = 300)
	private String interviewPatterns;

	@Column(name = "company_tag_status", length = 40)
	private String companyTagStatus;

	@Column(name = "company_tags", length = 240)
	private String companyTags;

	@Column(name = "time_complexity", length = 80)
	private String timeComplexity;

	@Column(name = "space_complexity", length = 80)
	private String spaceComplexity;

	@Column(name = "approach_summary", columnDefinition = "TEXT")
	private String approachSummary;

	@Column(name = "accepted_languages", length = 120)
	private String acceptedLanguages;

	@Column(name = "sample_explanations_json", columnDefinition = "TEXT")
	private String sampleExplanationsJson;

	@Column(name = "edge_cases_json", columnDefinition = "TEXT")
	private String edgeCasesJson;

	@Column(name = "task_steps_json", columnDefinition = "TEXT")
	private String taskStepsJson;

	@Column(name = "learning_objectives_json", columnDefinition = "TEXT")
	private String learningObjectivesJson;

	@Column(name = "created_at", nullable = false, insertable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at")
	private Instant updatedAt;

	public ProblemMetadata() {
	}

	public Long getId() { return id; }
	public Problem getProblem() { return problem; }
	public void setProblem(Problem problem) { this.problem = problem; }
	public String getStableKey() { return stableKey; }
	public void setStableKey(String stableKey) { this.stableKey = stableKey; }
	public String getPackId() { return packId; }
	public void setPackId(String packId) { this.packId = packId; }
	public String getChallengeType() { return challengeType; }
	public void setChallengeType(String challengeType) { this.challengeType = challengeType; }
	public String getTopicLabel() { return topicLabel; }
	public void setTopicLabel(String topicLabel) { this.topicLabel = topicLabel; }
	public String getSubtopic() { return subtopic; }
	public void setSubtopic(String subtopic) { this.subtopic = subtopic; }
	public String getPrepTags() { return prepTags; }
	public void setPrepTags(String prepTags) { this.prepTags = prepTags; }
	public String getProvenanceType() { return provenanceType; }
	public void setProvenanceType(String provenanceType) { this.provenanceType = provenanceType; }
	public String getProvenanceLabel() { return provenanceLabel; }
	public void setProvenanceLabel(String provenanceLabel) { this.provenanceLabel = provenanceLabel; }
	public String getSourceName() { return sourceName; }
	public void setSourceName(String sourceName) { this.sourceName = sourceName; }
	public String getSourceUrl() { return sourceUrl; }
	public void setSourceUrl(String sourceUrl) { this.sourceUrl = sourceUrl; }
	public Integer getBeuSemester() { return beuSemester; }
	public void setBeuSemester(Integer beuSemester) { this.beuSemester = beuSemester; }
	public String getBeuSubjectCode() { return beuSubjectCode; }
	public void setBeuSubjectCode(String beuSubjectCode) { this.beuSubjectCode = beuSubjectCode; }
	public Integer getBeuExamYear() { return beuExamYear; }
	public void setBeuExamYear(Integer beuExamYear) { this.beuExamYear = beuExamYear; }
	public String getBeuQuestionNo() { return beuQuestionNo; }
	public void setBeuQuestionNo(String beuQuestionNo) { this.beuQuestionNo = beuQuestionNo; }
	public String getGateTopic() { return gateTopic; }
	public void setGateTopic(String gateTopic) { this.gateTopic = gateTopic; }
	public Integer getGateExamYear() { return gateExamYear; }
	public void setGateExamYear(Integer gateExamYear) { this.gateExamYear = gateExamYear; }
	public String getGateQuestionNo() { return gateQuestionNo; }
	public void setGateQuestionNo(String gateQuestionNo) { this.gateQuestionNo = gateQuestionNo; }
	public String getGateClassification() { return gateClassification; }
	public void setGateClassification(String gateClassification) { this.gateClassification = gateClassification; }
	public String getAlgorithmicConcept() { return algorithmicConcept; }
	public void setAlgorithmicConcept(String algorithmicConcept) { this.algorithmicConcept = algorithmicConcept; }
	public String getInterviewPatterns() { return interviewPatterns; }
	public void setInterviewPatterns(String interviewPatterns) { this.interviewPatterns = interviewPatterns; }
	public String getCompanyTagStatus() { return companyTagStatus; }
	public void setCompanyTagStatus(String companyTagStatus) { this.companyTagStatus = companyTagStatus; }
	public String getCompanyTags() { return companyTags; }
	public void setCompanyTags(String companyTags) { this.companyTags = companyTags; }
	public String getTimeComplexity() { return timeComplexity; }
	public void setTimeComplexity(String timeComplexity) { this.timeComplexity = timeComplexity; }
	public String getSpaceComplexity() { return spaceComplexity; }
	public void setSpaceComplexity(String spaceComplexity) { this.spaceComplexity = spaceComplexity; }
	public String getApproachSummary() { return approachSummary; }
	public void setApproachSummary(String approachSummary) { this.approachSummary = approachSummary; }
	public String getAcceptedLanguages() { return acceptedLanguages; }
	public void setAcceptedLanguages(String acceptedLanguages) { this.acceptedLanguages = acceptedLanguages; }
	public String getSampleExplanationsJson() { return sampleExplanationsJson; }
	public void setSampleExplanationsJson(String sampleExplanationsJson) { this.sampleExplanationsJson = sampleExplanationsJson; }
	public String getEdgeCasesJson() { return edgeCasesJson; }
	public void setEdgeCasesJson(String edgeCasesJson) { this.edgeCasesJson = edgeCasesJson; }
	public String getTaskStepsJson() { return taskStepsJson; }
	public void setTaskStepsJson(String taskStepsJson) { this.taskStepsJson = taskStepsJson; }
	public String getLearningObjectivesJson() { return learningObjectivesJson; }
	public void setLearningObjectivesJson(String learningObjectivesJson) { this.learningObjectivesJson = learningObjectivesJson; }
	public Instant getCreatedAt() { return createdAt; }
	public Instant getUpdatedAt() { return updatedAt; }
	public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
