'use strict';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CYCLE_MODES = new Set(['audit','plan','execute','verify']);
const CYCLE_STATUSES = new Set(['succeeded','no_op','failed','blocked','timed_out']);
const TASK_STATUSES = new Set(['ready','blocked','proposed_pr']);
const MEMORY_KINDS = new Set(['decision','architecture','repository_map','known_issue','failed_approach','lesson','risk']);

class EngineeringMemoryClient {
  constructor({ url, serviceRoleKey, fetchImpl = fetch } = {}) {
    this.url = String(url || '').replace(/\/+$/, '');
    this.serviceRoleKey = serviceRoleKey || '';
    this.fetchImpl = fetchImpl;
  }
  async rpc(name, payload) {
    if (!this.url || !this.serviceRoleKey) { const e = new Error('Engineering memory backend is not configured'); e.code = 'not_configured'; throw e; }
    const allowed = new Set(['saqr_engineering_get_state','saqr_engineering_start_cycle','saqr_engineering_lease_specific_task','saqr_engineering_finish_task','saqr_engineering_finish_cycle','saqr_engineering_propose_memory','saqr_engineering_record_roadmap_evidence']);
    if (!allowed.has(name)) throw new Error('Unsupported engineering memory operation');
    const response = await this.fetchImpl(this.url + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: { apikey: this.serviceRoleKey, authorization: 'Bearer ' + this.serviceRoleKey, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) { const e = new Error('Engineering memory operation failed (' + response.status + ')'); e.status = response.status; throw e; }
    return response.json();
  }
  async getState(ownerUserId) {
    requireOwner(ownerUserId);
    const state = await this.rpc('saqr_engineering_get_state',{p_owner_user_id:ownerUserId});
    if (!state || typeof state !== 'object' || Array.isArray(state) || !state.backlog || !Array.isArray(state.backlog.recent) || !Array.isArray(state.cycles) || !Array.isArray(state.memory)) throw new Error('Engineering memory returned an invalid state payload');
    return state;
  }
  async startCycle(ownerUserId,{cycleKey,mode,taskId=null,planSummary=''}) {
    requireOwner(ownerUserId);
    if(typeof cycleKey!=='string'||cycleKey.length<16||cycleKey.length>200||!CYCLE_MODES.has(mode)|| (taskId!==null&&!UUID.test(taskId)) || typeof planSummary!=='string'||planSummary.length>8000) throw new TypeError('Invalid engineering cycle input');
    return this.rpc('saqr_engineering_start_cycle',{p_owner_user_id:ownerUserId,p_cycle_key:cycleKey,p_mode:mode,p_task_id:taskId,p_plan_summary:planSummary});
  }
  async leaseTask(ownerUserId,{taskId,workerId,leaseSeconds=900}) {
    requireOwner(ownerUserId);
    if(!UUID.test(String(taskId||''))||typeof workerId!=='string'||!workerId.trim()||workerId.trim().length>120||!Number.isInteger(leaseSeconds)) throw new TypeError('Invalid engineering task lease input');
    return this.rpc('saqr_engineering_lease_specific_task',{p_owner_user_id:ownerUserId,p_task_id:taskId,p_worker_id:workerId,p_lease_seconds:leaseSeconds});
  }
  async finishTask(ownerUserId,{taskId,workerId,nextStatus,errorCode=null}) {
    requireOwner(ownerUserId);
    if(!UUID.test(String(taskId||''))||typeof workerId!=='string'||!workerId.trim()||workerId.trim().length>120||!TASK_STATUSES.has(nextStatus)||(errorCode!==null&&(typeof errorCode!=='string'||errorCode.length>120))) throw new TypeError('Invalid engineering task completion input');
    return this.rpc('saqr_engineering_finish_task',{p_owner_user_id:ownerUserId,p_task_id:taskId,p_worker_id:workerId,p_next_status:nextStatus,p_error_code:errorCode});
  }
  async finishCycle(ownerUserId,{cycleId,status,resultSummary='',changedPaths=[],testEvidence={},prUrl=null,commitSha=null,failureCode=null,durationMs=null}) {
    requireOwner(ownerUserId);
    if(!UUID.test(String(cycleId||''))||!CYCLE_STATUSES.has(status)||typeof resultSummary!=='string'||resultSummary.length>8000||!Array.isArray(changedPaths)||changedPaths.length>50||changedPaths.some(p=>typeof p!=='string'||p.length>300)||!testEvidence||typeof testEvidence!=='object'||Array.isArray(testEvidence)||Buffer.byteLength(JSON.stringify(testEvidence))>16000||(prUrl!==null&&(typeof prUrl!=='string'||prUrl.length>2048))||(commitSha!==null&&(typeof commitSha!=='string'||commitSha.length>80))||(failureCode!==null&&(typeof failureCode!=='string'||failureCode.length>120))||(durationMs!==null&&(!Number.isSafeInteger(durationMs)||durationMs<0))) throw new TypeError('Invalid engineering cycle result');
    return this.rpc('saqr_engineering_finish_cycle',{p_owner_user_id:ownerUserId,p_cycle_id:cycleId,p_status:status,p_result_summary:resultSummary,p_changed_paths:changedPaths,p_test_evidence:testEvidence,p_pr_url:prUrl,p_commit_sha:commitSha,p_failure_code:failureCode,p_duration_ms:durationMs});
  }
  async recordRoadmapEvidence(ownerUserId,{stageKey,evidenceKey,status='proposed',sourceKind=null,sourceRef=null,evidence={},verifiedBy=null}) {
    requireOwner(ownerUserId);
    const stages = new Set(['cto_mandate','engineering_memory','specialist_team','self_improvement','autonomous_operations','independent_verification','release_autonomy','continuous_evolution']);
    const statuses = new Set(['proposed','verified','rejected']);
    const sourceKinds = new Set(['owner_approval','github_check','runtime_probe','security_review','deployment_health','independent_review']);
    if(!stages.has(stageKey)||typeof evidenceKey!=='string'||!evidenceKey.trim()||evidenceKey.length>80||!statuses.has(status)
      ||(sourceKind!==null&&!sourceKinds.has(sourceKind))
      ||(sourceRef!==null&&(typeof sourceRef!=='string'||sourceRef.length>2048))
      ||!evidence||typeof evidence!=='object'||Array.isArray(evidence)||Buffer.byteLength(JSON.stringify(evidence))>16000
      ||(verifiedBy!==null&&(typeof verifiedBy!=='string'||verifiedBy.length>120))
      ||(status==='verified'&&(!sourceKind||!sourceRef||!verifiedBy))) throw new TypeError('Invalid roadmap evidence input');
    return this.rpc('saqr_engineering_record_roadmap_evidence',{
      p_owner_user_id:ownerUserId,p_stage_key:stageKey,p_evidence_key:evidenceKey,p_status:status,
      p_source_kind:sourceKind,p_source_ref:sourceRef,p_evidence:evidence,p_verified_by:verifiedBy
    });
  }
  async proposeMemory(ownerUserId,{kind,subject,content,sourceCycleId=null,sourcePrUrl=null,confidence=0.5,tags=[]}) {
    requireOwner(ownerUserId);
    if(!MEMORY_KINDS.has(kind)||typeof subject!=='string'||!subject.trim()||subject.length>240||typeof content!=='string'||!content.trim()||content.length>12000||(sourceCycleId!==null&&!UUID.test(sourceCycleId))||(sourcePrUrl!==null&&(typeof sourcePrUrl!=='string'||sourcePrUrl.length>2048))||typeof confidence!=='number'||confidence<0||confidence>1||!Array.isArray(tags)||tags.length>20||tags.some(t=>typeof t!=='string'||t.length>80)) throw new TypeError('Invalid engineering memory proposal');
    return this.rpc('saqr_engineering_propose_memory',{p_owner_user_id:ownerUserId,p_kind:kind,p_subject:subject,p_content:content,p_source_cycle_id:sourceCycleId,p_source_pr_url:sourcePrUrl,p_confidence:confidence,p_tags:tags});
  }
}
function requireOwner(ownerUserId) {
  if(!UUID.test(String(ownerUserId||''))) { const e=new TypeError('A verified owner UUID is required'); e.code='invalid_owner'; throw e; }
}
module.exports = { EngineeringMemoryClient, UUID };
