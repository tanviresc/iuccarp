import { asc, eq } from 'drizzle-orm';
import type { DepartmentDto } from '@iuccarp/shared';
import { schema, type AppDatabase } from '../data-access-layer/index.js';

export interface DepartmentRepository {
  listAll(): Promise<DepartmentDto[]>;
  findById(departmentId: number): Promise<DepartmentDto | null>;
}

export class DrizzleDepartmentRepository implements DepartmentRepository {
  constructor(private readonly db: AppDatabase) {}

  async listAll(): Promise<DepartmentDto[]> {
    return this.db
      .select()
      .from(schema.department)
      .orderBy(asc(schema.department.code));
  }

  async findById(departmentId: number): Promise<DepartmentDto | null> {
    const rows = await this.db
      .select()
      .from(schema.department)
      .where(eq(schema.department.departmentId, departmentId))
      .limit(1);
    return rows[0] ?? null;
  }
}

export class InMemoryDepartmentRepository implements DepartmentRepository {
  private readonly items: DepartmentDto[];

  constructor(
    initial: DepartmentDto[] = [
      { departmentId: 1, name: 'Computer Science and Engineering', code: 'CSE' },
      { departmentId: 2, name: 'Electrical and Electronic Engineering', code: 'EEE' },
      { departmentId: 3, name: 'Business Administration', code: 'BBA' },
      { departmentId: 4, name: 'Information and Communications Engineering', code: 'ICE' },
    ]
  ) {
    this.items = initial.map((d) => ({ ...d }));
  }

  async listAll(): Promise<DepartmentDto[]> {
    return [...this.items].sort((a, b) => a.code.localeCompare(b.code));
  }

  async findById(departmentId: number): Promise<DepartmentDto | null> {
    const found = this.items.find((d) => d.departmentId === departmentId);
    return found ? { ...found } : null;
  }
}
