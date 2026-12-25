import { prisma } from "../db/prisma";
import { lockGroup } from "../db/locks";
import { hash } from "bcryptjs";
import { AppError } from "../errors/app-error";
import type { AuthenticatedActor } from "../permissions/actor";
import { requireRole } from "../permissions/actor";
import { createGroupRequestSchema, createStudentSchema, createUserSchema, homeworkSchema, testSchema, updateGroupSchema, updateHomeworkSchema, updateStudentSchema, updateTestSchema, updateUserSchema } from "../validators";
import { writeAuditLog } from "./audit.service";
import { requireTeacherGroupAccess } from "./ownership.service";
import { z } from "zod";
import type { Prisma } from "../../generated/prisma/client";

const publicUser = { id:true,email:true,phone:true,firstName:true,lastName:true,middleName:true,role:true,status:true,createdAt:true,updatedAt:true,archivedAt:true } as const;

async function ensureIinAvailable(iin:string, exceptUserId?:string) {
  const existing=await prisma.user.findUnique({where:{iin},select:{id:true}});
  if(existing&&existing.id!==exceptUserId) throw new AppError("CONFLICT","Пользователь с таким ИИН уже существует",409);
}

export async function createUser(raw:unknown, actor:AuthenticatedActor|null) {
  const trusted=requireRole(actor,["ADMIN"]), input=createUserSchema.parse(raw);
  await ensureIinAvailable(input.iin);
  return prisma.$transaction(async tx=>{
    const {password,...profile}=input; const passwordHash=await hash(password,12);
    const created=await tx.user.create({data:{...profile,passwordHash,teacherProfile:input.role==="TEACHER"?{create:{}}:undefined,parentProfile:input.role==="PARENT"?{create:{}}:undefined},select:publicUser});
    await writeAuditLog(tx,{actorUserId:trusted.userId,action:"CREATE",entityType:"User",entityId:created.id,newData:created}); return created;
  });
}

export async function updateUser(userId:string, raw:unknown, actor:AuthenticatedActor|null) {
  const trusted=requireRole(actor,["ADMIN"]), input=updateUserSchema.parse(raw);
  if(input.iin) await ensureIinAvailable(input.iin,userId);
  return prisma.$transaction(async tx=>{
    const previous=await tx.user.findFirst({where:{id:userId,archivedAt:null},select:publicUser});
    if(!previous) throw new AppError("NOT_FOUND","Пользователь не найден",404);
    const {password,...profile}=input; const passwordHash=password?await hash(password,12):undefined;
    const updated=await tx.user.update({where:{id:userId},data:{...profile,passwordHash},select:publicUser});
    if(passwordHash)await tx.authSession.updateMany({where:{userId,revokedAt:null},data:{revokedAt:new Date()}});
    await writeAuditLog(tx,{actorUserId:trusted.userId,action:"UPDATE",entityType:"User",entityId:userId,previousData:previous,newData:updated}); return updated;
  });
}

export async function archiveUser(userId:string, actor:AuthenticatedActor|null) {
  const trusted=requireRole(actor,["ADMIN"]);
  if(userId===trusted.userId) throw new AppError("BUSINESS_RULE_VIOLATION","Нельзя архивировать текущего пользователя",409);
  return prisma.$transaction(async tx=>{
    const previous=await tx.user.findFirst({where:{id:userId,archivedAt:null},select:publicUser}); if(!previous) throw new AppError("NOT_FOUND","Пользователь не найден",404);
    const now=new Date();
    if(previous.role==="TEACHER") await tx.teacherGroupAssignment.updateMany({where:{teacherId:userId,isCurrent:true},data:{isCurrent:false,endedAt:now}});
    const updated=await tx.user.update({where:{id:userId},data:{status:"ARCHIVED",archivedAt:now},select:publicUser});
    await tx.authSession.updateMany({where:{userId,revokedAt:null},data:{revokedAt:now}});
    await writeAuditLog(tx,{actorUserId:trusted.userId,action:"ARCHIVE",entityType:"User",entityId:userId,previousData:previous,newData:updated}); return updated;
  });
}

export async function restoreUser(userId:string, actor:AuthenticatedActor|null) {
  const trusted=requireRole(actor,["ADMIN"]);
  return prisma.$transaction(async tx=>{
    const previous=await tx.user.findFirst({where:{id:userId,archivedAt:{not:null}},select:publicUser});
    if(!previous) throw new AppError("NOT_FOUND","Архивный пользователь не найден",404);
    const restored=await tx.user.update({where:{id:userId},data:{status:"ACTIVE",archivedAt:null},select:publicUser});
    await writeAuditLog(tx,{actorUserId:trusted.userId,action:"RESTORE",entityType:"User",entityId:userId,previousData:previous,newData:restored});
    return restored;
  });
}

export async function createStudent(raw:unknown, actor:AuthenticatedActor|null) {
  const trusted=requireRole(actor,["ADMIN"]), input=createStudentSchema.parse(raw);
  return prisma.$transaction(async tx=>{
    const created=await tx.student.create({data:input,select:{id:true,firstName:true,lastName:true,status:true,currentLevel:true,createdAt:true}});
    await tx.learningHistoryEvent.create({data:{studentId:created.id,eventType:"STUDENT_CREATED",eventDate:new Date(),actorUserId:trusted.userId,title:"Ученик создан"}});
    await writeAuditLog(tx,{actorUserId:trusted.userId,action:"CREATE",entityType:"Student",entityId:created.id,newData:created}); return created;
  });
}

export async function createStudentWithRelations(raw:unknown, actor:AuthenticatedActor|null) {
  const trusted=requireRole(actor,["ADMIN"]);
  const links=z.object({parentId:z.string().uuid().optional().nullable(),groupId:z.string().uuid().optional().nullable(),relationType:z.enum(["MOTHER","FATHER","GUARDIAN","OTHER"]).default("GUARDIAN")}).parse(raw);
  const input=createStudentSchema.parse(raw);
  return prisma.$transaction(async tx=>{
    const now=new Date();
    if(links.parentId&&!await tx.user.findFirst({where:{id:links.parentId,role:"PARENT",status:"ACTIVE",archivedAt:null},select:{id:true}}))throw new AppError("NOT_FOUND","Активный родитель не найден",404);
    if(links.groupId){
      await lockGroup(tx,links.groupId);
      const group=await tx.group.findFirst({where:{id:links.groupId,archivedAt:null,status:{in:["RECRUITING","ACTIVE"]}},select:{capacity:true,_count:{select:{enrollments:{where:{status:"ACTIVE"}}}}}});
      if(!group)throw new AppError("NOT_FOUND","Активная группа не найдена",404);
      if(group._count.enrollments>=group.capacity)throw new AppError("BUSINESS_RULE_VIOLATION","В группе нет свободных мест",409);
    }
    const created=await tx.student.create({data:input,select:{id:true,firstName:true,lastName:true,status:true,currentLevel:true,createdAt:true}});
    await tx.learningHistoryEvent.create({data:{studentId:created.id,eventType:"STUDENT_CREATED",eventDate:now,actorUserId:trusted.userId,title:"Ученик создан"}});
    if(links.parentId){
      const relation=await tx.parentStudentRelation.create({data:{parentId:links.parentId,studentId:created.id,relationType:links.relationType,isPrimary:true},select:{id:true,parentId:true,studentId:true}});
      await tx.learningHistoryEvent.create({data:{studentId:created.id,eventType:"PARENT_LINKED",eventDate:now,actorUserId:trusted.userId,title:"Представитель привязан",newData:relation}});
      await writeAuditLog(tx,{actorUserId:trusted.userId,action:"LINK",entityType:"ParentStudentRelation",entityId:relation.id,newData:relation});
    }
    if(links.groupId){
      const enrollment=await tx.studentGroupEnrollment.create({data:{studentId:created.id,groupId:links.groupId,startedAt:now,status:"ACTIVE"},select:{id:true,studentId:true,groupId:true}});
      await tx.learningHistoryEvent.create({data:{studentId:created.id,eventType:"GROUP_ENROLLED",eventDate:now,actorUserId:trusted.userId,groupId:links.groupId,title:"Ученик зачислен в группу",newData:enrollment}});
      await writeAuditLog(tx,{actorUserId:trusted.userId,action:"LINK",entityType:"StudentGroupEnrollment",entityId:enrollment.id,newData:enrollment});
    }
    await writeAuditLog(tx,{actorUserId:trusted.userId,action:"CREATE",entityType:"Student",entityId:created.id,newData:created}); return created;
  });
}

export async function updateStudent(studentId:string, raw:unknown, actor:AuthenticatedActor|null) {
  const trusted=requireRole(actor,["ADMIN"]), input=updateStudentSchema.parse(raw);
  return prisma.$transaction(async tx=>{
    const previous=await tx.student.findFirst({where:{id:studentId,archivedAt:null},select:{id:true,firstName:true,lastName:true,status:true,currentLevel:true,note:true}}); if(!previous) throw new AppError("NOT_FOUND","Ученик не найден",404);
    if(input.status==="COMPLETED") await tx.studentGroupEnrollment.updateMany({where:{studentId,status:"ACTIVE"},data:{status:"COMPLETED",endedAt:new Date(),transferReason:"Обучение завершено"}});
    const updated=await tx.student.update({where:{id:studentId},data:input,select:{id:true,firstName:true,lastName:true,status:true,currentLevel:true,note:true,updatedAt:true}});
    await writeAuditLog(tx,{actorUserId:trusted.userId,action:"UPDATE",entityType:"Student",entityId:studentId,previousData:previous,newData:updated}); return updated;
  });
}

export async function restoreStudent(studentId:string, actor:AuthenticatedActor|null) {
  const trusted=requireRole(actor,["ADMIN"]);
  return prisma.$transaction(async tx=>{
    const previous=await tx.student.findFirst({where:{id:studentId,archivedAt:{not:null}},select:{id:true,status:true,archivedAt:true}});
    if(!previous) throw new AppError("NOT_FOUND","Архивный ученик не найден",404);
    const restored=await tx.student.update({where:{id:studentId},data:{status:"ACTIVE",archivedAt:null},select:{id:true,status:true,archivedAt:true}});
    await tx.learningHistoryEvent.create({data:{studentId,eventType:"STUDENT_RESTORED",eventDate:new Date(),actorUserId:trusted.userId,title:"Ученик восстановлен"}});
    await writeAuditLog(tx,{actorUserId:trusted.userId,action:"RESTORE",entityType:"Student",entityId:studentId,previousData:previous,newData:restored}); return restored;
  });
}

const SYSTEM_COURSE_NAME="Внутренняя программа Happy Town";

function academicYearFor(value:Date){
  const year=value.getUTCFullYear(),startYear=value.getUTCMonth()>=8?year:year-1;
  return {name:`${startYear}-${startYear+1}`,startDate:new Date(Date.UTC(startYear,8,1)),endDate:new Date(Date.UTC(startYear+1,7,31))};
}

export async function resolveGroupContext(tx:Prisma.TransactionClient,bookId:string,startDate:Date){
  const book=await tx.book.findFirst({where:{id:bookId,status:"ACTIVE",archivedAt:null},select:{id:true}});
  if(!book)throw new AppError("NOT_FOUND","Активный учебник не найден",404);
  let course=await tx.course.findFirst({where:{status:"ACTIVE",archivedAt:null},orderBy:{createdAt:"asc"},select:{id:true}});
  if(!course){
    course=await tx.course.upsert({where:{name:SYSTEM_COURSE_NAME},update:{status:"ACTIVE",archivedAt:null},create:{name:SYSTEM_COURSE_NAME,level:"Все уровни",description:"Служебная программа для групп Happy Town"},select:{id:true}});
    const skills=await tx.skillCategory.findMany({where:{isActive:true,archivedAt:null},orderBy:{order:"asc"},select:{id:true}});
    const courseId=course.id;if(skills.length)await tx.courseSkillCategory.createMany({data:skills.map((skill,index)=>({courseId,skillCategoryId:skill.id,order:index+1})),skipDuplicates:true});
  }
  let period=await tx.academicPeriod.findFirst({where:{status:"CURRENT",archivedAt:null,startDate:{lte:startDate},endDate:{gte:startDate}},orderBy:{startDate:"desc"},select:{id:true}});
  if(!period){
    const range=academicYearFor(startDate);
    const existing=await tx.academicPeriod.findUnique({where:{name_startDate_endDate:range},select:{id:true,archivedAt:true}});
    if(existing&&!existing.archivedAt) period=existing;
    else {
      const current=await tx.academicPeriod.findFirst({where:{isCurrent:true,archivedAt:null},select:{id:true}});
      const status=current?"PLANNED":"CURRENT",isCurrent=!current;
      period=await tx.academicPeriod.upsert({where:{name_startDate_endDate:range},update:{status,isCurrent,archivedAt:null},create:{...range,type:"ACADEMIC_YEAR",status,isCurrent},select:{id:true}});
    }
  }
  return {courseId:course.id,academicPeriodId:period.id};
}

async function ensureGroupNameAvailable(tx:Prisma.TransactionClient,name:string,academicPeriodId:string){
  const existing=await tx.group.findFirst({where:{name,academicPeriodId},select:{id:true}});
  if(existing)throw new AppError("CONFLICT","Группа с таким названием уже существует в этом учебном периоде, в том числе в архиве",409);
}

export async function createGroup(raw:unknown, actor:AuthenticatedActor|null) {
  const trusted=requireRole(actor,["ADMIN"]), input=createGroupRequestSchema.parse(raw);
  return prisma.$transaction(async tx=>{
    const startDate=input.startDate??new Date(),context=await resolveGroupContext(tx,input.bookId,startDate);
    await ensureGroupNameAvailable(tx,input.name,context.academicPeriodId);
    const created=await tx.group.create({data:{...input,...context,startDate},select:{id:true,name:true,level:true,capacity:true,status:true,startDate:true,endDate:true}});
    await writeAuditLog(tx,{actorUserId:trusted.userId,action:"CREATE",entityType:"Group",entityId:created.id,newData:created}); return created;
  });
}

export async function createGroupWithTeacher(raw:unknown, actor:AuthenticatedActor|null) {
  const trusted=requireRole(actor,["ADMIN"]), teacherId=z.string().uuid().optional().nullable().parse((raw as {teacherId?:unknown})?.teacherId), input=createGroupRequestSchema.parse(raw);
  return prisma.$transaction(async tx=>{
    if(teacherId&&!await tx.user.findFirst({where:{id:teacherId,role:"TEACHER",status:"ACTIVE",archivedAt:null},select:{id:true}}))throw new AppError("NOT_FOUND","Активный учитель не найден",404);
    const startDate=input.startDate??new Date(),context=await resolveGroupContext(tx,input.bookId,startDate);
    await ensureGroupNameAvailable(tx,input.name,context.academicPeriodId);
    const created=await tx.group.create({data:{...input,...context,startDate},select:{id:true,name:true,level:true,capacity:true,status:true,startDate:true,endDate:true}});
    if(teacherId){const assignment=await tx.teacherGroupAssignment.create({data:{teacherId,groupId:created.id,startedAt:startDate,isCurrent:true},select:{id:true,teacherId:true,groupId:true,startedAt:true}});await writeAuditLog(tx,{actorUserId:trusted.userId,action:"LINK",entityType:"TeacherGroupAssignment",entityId:assignment.id,newData:assignment});}
    await writeAuditLog(tx,{actorUserId:trusted.userId,action:"CREATE",entityType:"Group",entityId:created.id,newData:created}); return created;
  });
}

export async function updateGroup(groupId:string, raw:unknown, actor:AuthenticatedActor|null) {
  const trusted=requireRole(actor,["ADMIN"]), input=updateGroupSchema.parse(raw);
  return prisma.$transaction(async tx=>{
    await lockGroup(tx,groupId);
    const previous=await tx.group.findFirst({where:{id:groupId,archivedAt:null},select:{id:true,name:true,level:true,capacity:true,status:true,endDate:true,note:true}}); if(!previous) throw new AppError("NOT_FOUND","Группа не найдена",404);
    if(input.capacity!==undefined&&input.capacity<await tx.studentGroupEnrollment.count({where:{groupId,status:"ACTIVE"}}))throw new AppError("BUSINESS_RULE_VIOLATION","Вместимость меньше числа учеников в группе",409);
    const updated=await tx.group.update({where:{id:groupId},data:input,select:{id:true,name:true,level:true,capacity:true,status:true,endDate:true,note:true}});
    await writeAuditLog(tx,{actorUserId:trusted.userId,action:"UPDATE",entityType:"Group",entityId:groupId,previousData:previous,newData:updated}); return updated;
  });
}

export async function archiveGroup(groupId:string, actor:AuthenticatedActor|null) {
  const trusted=requireRole(actor,["ADMIN"]);
  return prisma.$transaction(async tx=>{
    const active=await tx.studentGroupEnrollment.count({where:{groupId,status:"ACTIVE"}}); if(active) throw new AppError("BUSINESS_RULE_VIOLATION","Сначала завершите активные зачисления",409);
    const updated=await tx.group.update({where:{id:groupId},data:{status:"ARCHIVED",archivedAt:new Date()},select:{id:true,status:true,archivedAt:true}});
    await writeAuditLog(tx,{actorUserId:trusted.userId,action:"ARCHIVE",entityType:"Group",entityId:groupId,newData:updated}); return updated;
  });
}

export async function restoreGroup(groupId:string, actor:AuthenticatedActor|null) {
  const trusted=requireRole(actor,["ADMIN"]);
  return prisma.$transaction(async tx=>{
    const previous=await tx.group.findFirst({where:{id:groupId,archivedAt:{not:null}},select:{id:true,status:true,archivedAt:true}});
    if(!previous) throw new AppError("NOT_FOUND","Архивная группа не найдена",404);
    const restored=await tx.group.update({where:{id:groupId},data:{status:"RECRUITING",archivedAt:null},select:{id:true,status:true,archivedAt:true}});
    await writeAuditLog(tx,{actorUserId:trusted.userId,action:"RESTORE",entityType:"Group",entityId:groupId,previousData:previous,newData:restored}); return restored;
  });
}

export async function createHomework(raw:unknown, actor:AuthenticatedActor|null) {
  const trusted=requireRole(actor,["ADMIN","TEACHER"]), input=homeworkSchema.parse(raw);
  return prisma.$transaction(async tx=>{
    await requireTeacherGroupAccess(tx,trusted,input.groupId);
    if(input.lessonId&&!await tx.lesson.findFirst({where:{id:input.lessonId,groupId:input.groupId,archivedAt:null},select:{id:true}}))throw new AppError("BUSINESS_RULE_VIOLATION","Урок не относится к этой группе",409);
    const created=await tx.homework.create({data:{...input,createdById:trusted.userId},select:{id:true,groupId:true,title:true,dueDate:true,createdAt:true}});
    const students=await tx.studentGroupEnrollment.findMany({where:{groupId:input.groupId,status:"ACTIVE"},select:{studentId:true}});
    if(students.length) await tx.studentHomeworkStatus.createMany({data:students.map(({studentId})=>({homeworkId:created.id,studentId})),skipDuplicates:true});
    await writeAuditLog(tx,{actorUserId:trusted.userId,action:"CREATE",entityType:"Homework",entityId:created.id,newData:created}); return created;
  });
}

export async function updateHomework(homeworkId:string, raw:unknown, actor:AuthenticatedActor|null) {
  const trusted=requireRole(actor,["ADMIN","TEACHER"]), input=updateHomeworkSchema.parse(raw);
  return prisma.$transaction(async tx=>{ const current=await tx.homework.findFirst({where:{id:homeworkId,archivedAt:null},select:{groupId:true}}); if(!current)throw new AppError("NOT_FOUND","Домашнее задание не найдено",404);await requireTeacherGroupAccess(tx,trusted,current.groupId);const updated=await tx.homework.update({where:{id:homeworkId},data:input,select:{id:true,title:true,dueDate:true,updatedAt:true}}); await writeAuditLog(tx,{actorUserId:trusted.userId,action:"UPDATE",entityType:"Homework",entityId:homeworkId,newData:updated}); return updated; });
}

export async function archiveHomework(homeworkId:string, actor:AuthenticatedActor|null) {
  const trusted=requireRole(actor,["ADMIN","TEACHER"]); return prisma.$transaction(async tx=>{const current=await tx.homework.findFirst({where:{id:homeworkId,archivedAt:null},select:{groupId:true}});if(!current)throw new AppError("NOT_FOUND","Домашнее задание не найдено",404);await requireTeacherGroupAccess(tx,trusted,current.groupId);const updated=await tx.homework.update({where:{id:homeworkId},data:{archivedAt:new Date()},select:{id:true,archivedAt:true}}); await writeAuditLog(tx,{actorUserId:trusted.userId,action:"ARCHIVE",entityType:"Homework",entityId:homeworkId,newData:updated}); return updated; });
}

export async function createTest(raw:unknown, actor:AuthenticatedActor|null) {
  const trusted=requireRole(actor,["ADMIN","TEACHER"]), input=testSchema.parse(raw); return prisma.$transaction(async tx=>{await requireTeacherGroupAccess(tx,trusted,input.groupId);if(!await tx.unit.findFirst({where:{id:input.unitId,archivedAt:null,book:{groups:{some:{id:input.groupId}}}},select:{id:true}}))throw new AppError("BUSINESS_RULE_VIOLATION","Раздел не относится к учебнику группы",409);const created=await tx.test.create({data:{...input,createdById:trusted.userId},select:{id:true,groupId:true,title:true,testDate:true,maxScore:true,status:true}}); await writeAuditLog(tx,{actorUserId:trusted.userId,action:"CREATE",entityType:"Test",entityId:created.id,newData:created}); return created; });
}

export async function updateTest(testId:string, raw:unknown, actor:AuthenticatedActor|null) {
  const trusted=requireRole(actor,["ADMIN","TEACHER"]), input=updateTestSchema.parse(raw); return prisma.$transaction(async tx=>{const current=await tx.test.findFirst({where:{id:testId,archivedAt:null},select:{groupId:true}});if(!current)throw new AppError("NOT_FOUND","Тест не найден",404);await requireTeacherGroupAccess(tx,trusted,current.groupId);const updated=await tx.test.update({where:{id:testId},data:input,select:{id:true,title:true,testDate:true,maxScore:true,status:true}}); await writeAuditLog(tx,{actorUserId:trusted.userId,action:"UPDATE",entityType:"Test",entityId:testId,newData:updated}); return updated; });
}

export async function archiveTest(testId:string, actor:AuthenticatedActor|null) {
  const trusted=requireRole(actor,["ADMIN","TEACHER"]); return prisma.$transaction(async tx=>{const current=await tx.test.findFirst({where:{id:testId,archivedAt:null},select:{groupId:true}});if(!current)throw new AppError("NOT_FOUND","Тест не найден",404);await requireTeacherGroupAccess(tx,trusted,current.groupId);const updated=await tx.test.update({where:{id:testId},data:{status:"ARCHIVED",archivedAt:new Date()},select:{id:true,status:true,archivedAt:true}}); await writeAuditLog(tx,{actorUserId:trusted.userId,action:"ARCHIVE",entityType:"Test",entityId:testId,newData:updated}); return updated; });
}
