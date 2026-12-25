import { readJsonObject } from "../../../../lib/http/read-json";
import { AppError } from "../../../../lib/errors/app-error";
import { requireAdmin } from "../../../../lib/auth/authorization";
import { apiError } from "../../../../lib/http/api-response";
import { createGroupWithTeacher, createStudentWithRelations, createUser } from "../../../../lib/services/management.service";
import type { AdminEntityKind } from "../../../../lib/types/admin-api";
import { revalidatePath } from "next/cache";

export const runtime="nodejs"; export const dynamic="force-dynamic";
const kinds=new Set<AdminEntityKind>(["parents","teachers","students","groups"]);
const kindOf=(value:string|null)=>{if(!value||!kinds.has(value as AdminEntityKind))throw new AppError("VALIDATION_ERROR","Неизвестный тип сущности",400);return value as AdminEntityKind};

export async function POST(request:Request){try{const user=await requireAdmin(),body=await readJsonObject(request),kind=kindOf(body.kind),actor={userId:user.userId,role:user.role};let item;if(kind==="parents"||kind==="teachers")item=await createUser({...body.data,role:kind==="parents"?"PARENT":"TEACHER"},actor);else if(kind==="students")item=await createStudentWithRelations(body.data,actor);else item=await createGroupWithTeacher(body.data,actor);for(const path of ["/admin/parents","/admin/teachers","/admin/students","/admin/groups","/parent","/teacher","/teacher/groups"])revalidatePath(path);return Response.json({ok:true,item},{status:201});}catch(error){return apiError(error)}}
