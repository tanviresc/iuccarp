import { eq } from 'drizzle-orm';
import type { SupportedLanguage, UserRole, UserStatus } from '@iuccarp/shared';
import { schema, withTransaction, type AppDatabase } from '../data-access-layer/index.js';

export interface AccountRecord {
  userId: number;
  email: string;
  personalEmail: string | null;
  passwordHash: string;
  role: UserRole;
  fullName: string;
  mobileEncrypted: Buffer | null;
  universityId: string | null;
  preferredLanguage: SupportedLanguage;
  status: UserStatus;
  failedLoginCount: number;
  lockedUntil: Date | null;
  emailVerifiedAt: Date | null;
  createdAt: Date;
  isResearcher: boolean;
}

export interface StudentProfileRecord {
  userId: number;
  departmentId: number;
  departmentName?: string;
  admissionTerm: string;
  expectedGraduationYear: number | null;
}

export interface FacultyProfileRecord {
  userId: number;
  departmentId: number;
  departmentName?: string;
  designation: string;
  isResearcher: boolean;
}

export interface EmployerProfileRecord {
  userId: number;
  organizationName: string;
  industry: string | null;
  website: string | null;
  officialEmail: string;
  allowsDirectOutreach: boolean;
  recruitmentEmail: string | null;
}

export interface AlumniProfileRecord {
  userId: number;
  batchYear: number;
  graduationYear: number;
  currentPosition: string | null;
  organization: string | null;
  industry: string | null;
  careerPath: string | null;
  higherStudies: string | null;
  preferredContact: 'in_platform' | 'linkedin' | 'email';
  linkedinUrl: string | null;
}

export interface FullAccountData {
  user: AccountRecord;
  studentProfile?: StudentProfileRecord;
  facultyProfile?: FacultyProfileRecord;
  employerProfile?: EmployerProfileRecord;
  alumniProfile?: AlumniProfileRecord;
}

export interface CreateAccountInput {
  user: Omit<AccountRecord, 'userId' | 'isResearcher'>;
  studentProfile?: Omit<StudentProfileRecord, 'userId' | 'departmentName'>;
  facultyProfile?: Omit<FacultyProfileRecord, 'userId' | 'departmentName'>;
  employerProfile?: Omit<EmployerProfileRecord, 'userId'>;
  alumniProfile?: Omit<AlumniProfileRecord, 'userId'>;
}

export interface UpdateProfilePatch {
  fullName?: string;
  personalEmail?: string | null;
  mobileEncrypted?: Buffer | null;
  preferredLanguage?: SupportedLanguage;
  expectedGraduationYear?: number | null;
  designation?: string;
  organizationName?: string;
  industry?: string | null;
  website?: string | null;
  allowsDirectOutreach?: boolean;
  recruitmentEmail?: string | null;
  currentPosition?: string | null;
  organization?: string | null;
  careerPath?: string | null;
  higherStudies?: string | null;
  linkedinUrl?: string | null;
}

export interface AccountRepository {
  findByEmail(email: string): Promise<AccountRecord | null>;
  findById(userId: number): Promise<AccountRecord | null>;
  findByUniversityId(universityId: string): Promise<AccountRecord | null>;
  createAccountWithProfile(input: CreateAccountInput): Promise<AccountRecord>;
  markEmailVerified(userId: number, verifiedAt: Date, nextStatus: UserStatus): Promise<void>;
  updateLoginFailure(
    userId: number,
    failedCount: number,
    status: UserStatus,
    lockedUntil: Date | null
  ): Promise<void>;
  resetLoginFailures(userId: number, nextStatus?: UserStatus): Promise<void>;
  updatePasswordHash(userId: number, passwordHash: string, clearLockout: boolean): Promise<void>;
  updateStatus(userId: number, status: UserStatus): Promise<void>;
  updatePreferredLanguage(userId: number, language: SupportedLanguage): Promise<void>;
  getFullProfile(userId: number): Promise<FullAccountData | null>;
  updateProfile(userId: number, role: UserRole, patch: UpdateProfilePatch): Promise<void>;
  upsertAlumniProfile(profile: AlumniProfileRecord): Promise<void>;
  promoteStudentToAlumni(userId: number, personalEmail: string): Promise<void>;
}

export class DrizzleAccountRepository implements AccountRepository {
  constructor(private readonly db: AppDatabase) {}

  async findByEmail(email: string): Promise<AccountRecord | null> {
    const normalized = email.trim().toLowerCase();
    const rows = await this.db
      .select({
        user: schema.user,
        isResearcher: schema.facultyProfile.isResearcher,
      })
      .from(schema.user)
      .leftJoin(schema.facultyProfile, eq(schema.user.userId, schema.facultyProfile.userId))
      .where(eq(schema.user.email, normalized))
      .limit(1);

    const row = rows[0];
    if (!row) return null;
    return {
      ...row.user,
      isResearcher: Boolean(row.isResearcher),
    };
  }

  async findById(userId: number): Promise<AccountRecord | null> {
    const rows = await this.db
      .select({
        user: schema.user,
        isResearcher: schema.facultyProfile.isResearcher,
      })
      .from(schema.user)
      .leftJoin(schema.facultyProfile, eq(schema.user.userId, schema.facultyProfile.userId))
      .where(eq(schema.user.userId, userId))
      .limit(1);

    const row = rows[0];
    if (!row) return null;
    return {
      ...row.user,
      isResearcher: Boolean(row.isResearcher),
    };
  }

  async findByUniversityId(universityId: string): Promise<AccountRecord | null> {
    const rows = await this.db
      .select({
        user: schema.user,
        isResearcher: schema.facultyProfile.isResearcher,
      })
      .from(schema.user)
      .leftJoin(schema.facultyProfile, eq(schema.user.userId, schema.facultyProfile.userId))
      .where(eq(schema.user.universityId, universityId.trim()))
      .limit(1);

    const row = rows[0];
    if (!row) return null;
    return {
      ...row.user,
      isResearcher: Boolean(row.isResearcher),
    };
  }

  async createAccountWithProfile(input: CreateAccountInput): Promise<AccountRecord> {
    const userId = await withTransaction(this.db, async (tx) => {
      const [res] = await tx.insert(schema.user).values(input.user);
      const createdUserId = res.insertId;

      if (input.studentProfile) {
        await tx.insert(schema.studentProfile).values({
          userId: createdUserId,
          ...input.studentProfile,
        });
      } else if (input.facultyProfile) {
        await tx.insert(schema.facultyProfile).values({
          userId: createdUserId,
          ...input.facultyProfile,
        });
      } else if (input.employerProfile) {
        await tx.insert(schema.employerProfile).values({
          userId: createdUserId,
          ...input.employerProfile,
        });
      } else if (input.alumniProfile) {
        await tx.insert(schema.alumniProfile).values({
          userId: createdUserId,
          ...input.alumniProfile,
        });
      }

      return createdUserId;
    });

    const created = await this.findById(userId);
    if (!created) throw new Error('Failed to retrieve created user');
    return created;
  }

  async markEmailVerified(userId: number, verifiedAt: Date, nextStatus: UserStatus): Promise<void> {
    await this.db
      .update(schema.user)
      .set({ emailVerifiedAt: verifiedAt, status: nextStatus })
      .where(eq(schema.user.userId, userId));
  }

  async updateLoginFailure(
    userId: number,
    failedCount: number,
    status: UserStatus,
    lockedUntil: Date | null
  ): Promise<void> {
    await this.db
      .update(schema.user)
      .set({ failedLoginCount: failedCount, status, lockedUntil })
      .where(eq(schema.user.userId, userId));
  }

  async resetLoginFailures(userId: number, nextStatus?: UserStatus): Promise<void> {
    const patch: Partial<typeof schema.user.$inferInsert> = {
      failedLoginCount: 0,
      lockedUntil: null,
    };
    if (nextStatus) {
      patch.status = nextStatus;
    }
    await this.db.update(schema.user).set(patch).where(eq(schema.user.userId, userId));
  }

  async updatePasswordHash(userId: number, passwordHash: string, clearLockout: boolean): Promise<void> {
    const patch: Partial<typeof schema.user.$inferInsert> = { passwordHash };
    if (clearLockout) {
      patch.failedLoginCount = 0;
      patch.lockedUntil = null;
    }
    await this.db.update(schema.user).set(patch).where(eq(schema.user.userId, userId));
  }

  async updateStatus(userId: number, status: UserStatus): Promise<void> {
    await this.db.update(schema.user).set({ status }).where(eq(schema.user.userId, userId));
  }

  async updatePreferredLanguage(userId: number, language: SupportedLanguage): Promise<void> {
    await this.db
      .update(schema.user)
      .set({ preferredLanguage: language })
      .where(eq(schema.user.userId, userId));
  }

  async getFullProfile(userId: number): Promise<FullAccountData | null> {
    const user = await this.findById(userId);
    if (!user) return null;

    const result: FullAccountData = { user };

    const [student] = await this.db
      .select({
        profile: schema.studentProfile,
        departmentName: schema.department.name,
      })
      .from(schema.studentProfile)
      .leftJoin(schema.department, eq(schema.studentProfile.departmentId, schema.department.departmentId))
      .where(eq(schema.studentProfile.userId, userId))
      .limit(1);
    if (student) {
      result.studentProfile = {
        ...student.profile,
        departmentName: student.departmentName ?? undefined,
      };
    }

    const [faculty] = await this.db
      .select({
        profile: schema.facultyProfile,
        departmentName: schema.department.name,
      })
      .from(schema.facultyProfile)
      .leftJoin(schema.department, eq(schema.facultyProfile.departmentId, schema.department.departmentId))
      .where(eq(schema.facultyProfile.userId, userId))
      .limit(1);
    if (faculty) {
      result.facultyProfile = {
        ...faculty.profile,
        departmentName: faculty.departmentName ?? undefined,
      };
    }

    const [employer] = await this.db
      .select()
      .from(schema.employerProfile)
      .where(eq(schema.employerProfile.userId, userId))
      .limit(1);
    if (employer) {
      result.employerProfile = employer;
    }

    const [alumni] = await this.db
      .select()
      .from(schema.alumniProfile)
      .where(eq(schema.alumniProfile.userId, userId))
      .limit(1);
    if (alumni) {
      result.alumniProfile = alumni;
    }

    return result;
  }

  async updateProfile(userId: number, role: UserRole, patch: UpdateProfilePatch): Promise<void> {
    await withTransaction(this.db, async (tx) => {
      const userPatch: Partial<typeof schema.user.$inferInsert> = {};
      if (patch.fullName !== undefined) userPatch.fullName = patch.fullName;
      if (patch.personalEmail !== undefined) userPatch.personalEmail = patch.personalEmail;
      if (patch.mobileEncrypted !== undefined) userPatch.mobileEncrypted = patch.mobileEncrypted;
      if (patch.preferredLanguage !== undefined) userPatch.preferredLanguage = patch.preferredLanguage;

      if (Object.keys(userPatch).length > 0) {
        await tx.update(schema.user).set(userPatch).where(eq(schema.user.userId, userId));
      }

      if (role === 'student' && patch.expectedGraduationYear !== undefined) {
        await tx
          .update(schema.studentProfile)
          .set({ expectedGraduationYear: patch.expectedGraduationYear })
          .where(eq(schema.studentProfile.userId, userId));
      }

      if (role === 'faculty' && patch.designation !== undefined) {
        await tx
          .update(schema.facultyProfile)
          .set({ designation: patch.designation })
          .where(eq(schema.facultyProfile.userId, userId));
      }

      if (role === 'employer') {
        const empPatch: Partial<typeof schema.employerProfile.$inferInsert> = {};
        if (patch.organizationName !== undefined) empPatch.organizationName = patch.organizationName;
        if (patch.industry !== undefined) empPatch.industry = patch.industry;
        if (patch.website !== undefined) empPatch.website = patch.website;
        if (patch.allowsDirectOutreach !== undefined) {
          empPatch.allowsDirectOutreach = patch.allowsDirectOutreach;
        }
        if (patch.recruitmentEmail !== undefined) empPatch.recruitmentEmail = patch.recruitmentEmail;
        if (Object.keys(empPatch).length > 0) {
          await tx
            .update(schema.employerProfile)
            .set(empPatch)
            .where(eq(schema.employerProfile.userId, userId));
        }
      }

      if (role === 'alumni') {
        const aluPatch: Partial<typeof schema.alumniProfile.$inferInsert> = {};
        if (patch.currentPosition !== undefined) aluPatch.currentPosition = patch.currentPosition;
        if (patch.organization !== undefined) aluPatch.organization = patch.organization;
        if (patch.industry !== undefined) aluPatch.industry = patch.industry;
        if (patch.careerPath !== undefined) aluPatch.careerPath = patch.careerPath;
        if (patch.higherStudies !== undefined) aluPatch.higherStudies = patch.higherStudies;
        if (patch.linkedinUrl !== undefined) aluPatch.linkedinUrl = patch.linkedinUrl;
        if (Object.keys(aluPatch).length > 0) {
          await tx
            .update(schema.alumniProfile)
            .set(aluPatch)
            .where(eq(schema.alumniProfile.userId, userId));
        }
      }
    });
  }

  async upsertAlumniProfile(profile: AlumniProfileRecord): Promise<void> {
    await this.db
      .insert(schema.alumniProfile)
      .values(profile)
      .onDuplicateKeyUpdate({
        set: {
          batchYear: profile.batchYear,
          graduationYear: profile.graduationYear,
        },
      });
  }

  async promoteStudentToAlumni(userId: number, personalEmail: string): Promise<void> {
    await this.db
      .update(schema.user)
      .set({
        email: personalEmail.trim().toLowerCase(),
        role: 'alumni',
        status: 'active',
      })
      .where(eq(schema.user.userId, userId));
  }
}

export class InMemoryAccountRepository implements AccountRepository {
  private readonly records = new Map<number, AccountRecord>();
  private readonly studentProfiles = new Map<number, StudentProfileRecord>();
  private readonly facultyProfiles = new Map<number, FacultyProfileRecord>();
  private readonly employerProfiles = new Map<number, EmployerProfileRecord>();
  private readonly alumniProfiles = new Map<number, AlumniProfileRecord>();
  private nextUserId = 1;

  constructor(initial: AccountRecord[] = []) {
    for (const rec of initial) {
      this.records.set(rec.userId, { ...rec });
      if (rec.userId >= this.nextUserId) {
        this.nextUserId = rec.userId + 1;
      }
    }
  }

  seed(record: AccountRecord): void {
    this.records.set(record.userId, { ...record });
    if (record.userId >= this.nextUserId) {
      this.nextUserId = record.userId + 1;
    }
  }

  seedProfile(data: {
    studentProfile?: StudentProfileRecord;
    facultyProfile?: FacultyProfileRecord;
    employerProfile?: EmployerProfileRecord;
    alumniProfile?: AlumniProfileRecord;
  }): void {
    if (data.studentProfile) {
      this.studentProfiles.set(data.studentProfile.userId, { ...data.studentProfile });
    }
    if (data.facultyProfile) {
      this.facultyProfiles.set(data.facultyProfile.userId, { ...data.facultyProfile });
    }
    if (data.employerProfile) {
      this.employerProfiles.set(data.employerProfile.userId, { ...data.employerProfile });
    }
    if (data.alumniProfile) {
      this.alumniProfiles.set(data.alumniProfile.userId, { ...data.alumniProfile });
    }
  }

  async findByEmail(email: string): Promise<AccountRecord | null> {
    const normalized = email.trim().toLowerCase();
    for (const rec of this.records.values()) {
      if (rec.email.toLowerCase() === normalized) {
        return { ...rec };
      }
    }
    return null;
  }

  async findById(userId: number): Promise<AccountRecord | null> {
    const rec = this.records.get(userId);
    return rec ? { ...rec } : null;
  }

  async findByUniversityId(universityId: string): Promise<AccountRecord | null> {
    const normalized = universityId.trim();
    for (const rec of this.records.values()) {
      if (rec.universityId === normalized) {
        return { ...rec };
      }
    }
    return null;
  }

  async createAccountWithProfile(input: CreateAccountInput): Promise<AccountRecord> {
    const userId = this.nextUserId++;
    const rec: AccountRecord = {
      ...input.user,
      userId,
      isResearcher: Boolean(input.facultyProfile?.isResearcher),
    };
    this.records.set(userId, rec);

    if (input.studentProfile) {
      this.studentProfiles.set(userId, { userId, ...input.studentProfile });
    }
    if (input.facultyProfile) {
      this.facultyProfiles.set(userId, { userId, ...input.facultyProfile });
    }
    if (input.employerProfile) {
      this.employerProfiles.set(userId, { userId, ...input.employerProfile });
    }
    if (input.alumniProfile) {
      this.alumniProfiles.set(userId, { userId, ...input.alumniProfile });
    }

    return { ...rec };
  }

  async markEmailVerified(userId: number, verifiedAt: Date, nextStatus: UserStatus): Promise<void> {
    const rec = this.records.get(userId);
    if (!rec) return;
    rec.emailVerifiedAt = verifiedAt;
    rec.status = nextStatus;
  }

  async updateLoginFailure(
    userId: number,
    failedCount: number,
    status: UserStatus,
    lockedUntil: Date | null
  ): Promise<void> {
    const rec = this.records.get(userId);
    if (!rec) return;
    rec.failedLoginCount = failedCount;
    rec.status = status;
    rec.lockedUntil = lockedUntil;
  }

  async resetLoginFailures(userId: number, nextStatus?: UserStatus): Promise<void> {
    const rec = this.records.get(userId);
    if (!rec) return;
    rec.failedLoginCount = 0;
    rec.lockedUntil = null;
    if (nextStatus) {
      rec.status = nextStatus;
    }
  }

  async updatePasswordHash(userId: number, passwordHash: string, clearLockout: boolean): Promise<void> {
    const rec = this.records.get(userId);
    if (!rec) return;
    rec.passwordHash = passwordHash;
    if (clearLockout) {
      rec.failedLoginCount = 0;
      rec.lockedUntil = null;
    }
  }

  async updateStatus(userId: number, status: UserStatus): Promise<void> {
    const rec = this.records.get(userId);
    if (!rec) return;
    rec.status = status;
  }

  async updatePreferredLanguage(userId: number, language: SupportedLanguage): Promise<void> {
    const rec = this.records.get(userId);
    if (!rec) return;
    rec.preferredLanguage = language;
  }

  async getFullProfile(userId: number): Promise<FullAccountData | null> {
    const rec = this.records.get(userId);
    if (!rec) return null;
    return {
      user: { ...rec },
      studentProfile: this.studentProfiles.get(userId)
        ? { ...this.studentProfiles.get(userId)! }
        : undefined,
      facultyProfile: this.facultyProfiles.get(userId)
        ? { ...this.facultyProfiles.get(userId)! }
        : undefined,
      employerProfile: this.employerProfiles.get(userId)
        ? { ...this.employerProfiles.get(userId)! }
        : undefined,
      alumniProfile: this.alumniProfiles.get(userId)
        ? { ...this.alumniProfiles.get(userId)! }
        : undefined,
    };
  }

  async updateProfile(userId: number, role: UserRole, patch: UpdateProfilePatch): Promise<void> {
    const rec = this.records.get(userId);
    if (!rec) return;
    if (patch.fullName !== undefined) rec.fullName = patch.fullName;
    if (patch.personalEmail !== undefined) rec.personalEmail = patch.personalEmail;
    if (patch.mobileEncrypted !== undefined) rec.mobileEncrypted = patch.mobileEncrypted;
    if (patch.preferredLanguage !== undefined) rec.preferredLanguage = patch.preferredLanguage;

    if (role === 'student' && patch.expectedGraduationYear !== undefined) {
      const sp = this.studentProfiles.get(userId);
      if (sp) sp.expectedGraduationYear = patch.expectedGraduationYear;
    }
    if (role === 'faculty' && patch.designation !== undefined) {
      const fp = this.facultyProfiles.get(userId);
      if (fp) fp.designation = patch.designation;
    }
    if (role === 'employer') {
      const ep = this.employerProfiles.get(userId);
      if (ep) {
        if (patch.organizationName !== undefined) ep.organizationName = patch.organizationName;
        if (patch.industry !== undefined) ep.industry = patch.industry;
        if (patch.website !== undefined) ep.website = patch.website;
        if (patch.allowsDirectOutreach !== undefined) ep.allowsDirectOutreach = patch.allowsDirectOutreach;
        if (patch.recruitmentEmail !== undefined) ep.recruitmentEmail = patch.recruitmentEmail;
      }
    }
    if (role === 'alumni') {
      const ap = this.alumniProfiles.get(userId);
      if (ap) {
        if (patch.currentPosition !== undefined) ap.currentPosition = patch.currentPosition;
        if (patch.organization !== undefined) ap.organization = patch.organization;
        if (patch.industry !== undefined) ap.industry = patch.industry;
        if (patch.careerPath !== undefined) ap.careerPath = patch.careerPath;
        if (patch.higherStudies !== undefined) ap.higherStudies = patch.higherStudies;
        if (patch.linkedinUrl !== undefined) ap.linkedinUrl = patch.linkedinUrl;
      }
    }
  }

  async upsertAlumniProfile(profile: AlumniProfileRecord): Promise<void> {
    const existing = this.alumniProfiles.get(profile.userId);
    if (existing) {
      existing.batchYear = profile.batchYear;
      existing.graduationYear = profile.graduationYear;
    } else {
      this.alumniProfiles.set(profile.userId, { ...profile });
    }
  }

  async promoteStudentToAlumni(userId: number, personalEmail: string): Promise<void> {
    const rec = this.records.get(userId);
    if (!rec) return;
    rec.email = personalEmail.trim().toLowerCase();
    rec.role = 'alumni';
    rec.status = 'active';
  }

  async listAllFullProfiles(): Promise<FullAccountData[]> {
    const out: FullAccountData[] = [];
    for (const userId of this.records.keys()) {
      const full = await this.getFullProfile(userId);
      if (full) out.push(full);
    }
    return out;
  }
}
