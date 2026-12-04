import { CreateJobInput, JobVacancy } from '../../../types';
import { toCompany, toJob, toProfile } from '../mappers';
import { db, rowsOrThrow } from './client';
import { isPublicMemberProfile } from './profiles';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const fetchJobs = async (currentProfileId?: string): Promise<JobVacancy[]> => {
  const [jobRows, companyRows, profileRows] = await Promise.all([
    db().from('job_vacancies').select('*').order('created_at', { ascending: false }),
    db().from('companies').select('*'),
    db().from('profiles').select('*')
  ]);

  const companies = new Map(rowsOrThrow(companyRows).map((row) => [row.id, toCompany(row)]));
  const profiles = new Map(
    rowsOrThrow(profileRows)
      .map(toProfile)
      .filter(isPublicMemberProfile)
      .map((row) => [row.id, row])
  );
  const savedJobIds = new Set<string>();
  const appliedJobIds = new Set<string>();

  if (currentProfileId) {
    const [savedRows, applicationRows] = await Promise.all([
      db().from('saved_jobs').select('job_id').eq('user_id', currentProfileId),
      db().from('job_applications').select('job_id').eq('applicant_id', currentProfileId)
    ]);
    rowsOrThrow(savedRows).forEach((row) => row.job_id && savedJobIds.add(row.job_id));
    rowsOrThrow(applicationRows).forEach((row) => row.job_id && appliedJobIds.add(row.job_id));
  }

  return rowsOrThrow(jobRows).map((row) => {
    const company =
      (row.company_id ? companies.get(row.company_id) : undefined) ??
      toCompany({
        id: row.company_id || '',
        name: 'Unknown company',
        logo_url: null,
        industry: null,
        location: null,
        website: null,
        description: null,
        verified: null,
        created_at: null
      });
    const poster = row.poster_id ? profiles.get(row.poster_id) : undefined;
    return toJob(
      row,
      company,
      poster ? { full_name: poster.full_name, role: poster.role, avatar_url: poster.avatar_url } : undefined,
      { is_saved: savedJobIds.has(row.id), is_applied: appliedJobIds.has(row.id) }
    );
  });
};

export const toggleSaveJob = async (
  jobId: string,
  profileId: string,
  isSaved: boolean
): Promise<void> => {
  if (isSaved) {
    const { error } = await db()
      .from('saved_jobs')
      .delete()
      .eq('job_id', jobId)
      .eq('user_id', profileId);
    if (error) throw new Error(error.message);
    return;
  }
  const { error } = await db().from('saved_jobs').insert({ job_id: jobId, user_id: profileId });
  if (error) throw new Error(error.message);
};

export const applyJob = async (jobId: string, profileId: string): Promise<void> => {
  const { error } = await db().from('job_applications').insert({
    job_id: jobId,
    applicant_id: profileId,
    status: 'APPLIED'
  });
  if (error) throw new Error(error.message);
};

export const postJob = async (input: CreateJobInput): Promise<JobVacancy> => {
  let companyId = input.company_id;
  if (!UUID_PATTERN.test(companyId)) {
    const { data: companyRow, error: companyError } = await db()
      .from('companies')
      .insert({
        name: input.company.name,
        logo_url: input.company.logo_url,
        industry: input.company.industry,
        location: input.company.location,
        website: input.company.website ?? null,
        description: input.company.description ?? null
      })
      .select('*')
      .single();
    if (companyError) throw new Error(companyError.message);
    companyId = companyRow.id;
  }

  const { data, error } = await db()
    .from('job_vacancies')
    .insert({
      company_id: companyId,
      poster_id: input.poster_id,
      title: input.title,
      description: input.description,
      requirements: input.requirements,
      location: input.location,
      employment_type: input.employment_type,
      salary_range: input.salary_range ?? null,
      deadline: input.deadline,
      application_url: input.application_url ?? null,
      status: 'ACTIVE',
      work_mode: input.work_mode ?? null,
      faculty: input.faculty ?? null
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);

  return toJob(data, input.company, input.poster);
};
