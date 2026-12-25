import { notFoundOrThrow } from "../../lib/http/not-found";
import { requireParent } from "../../lib/auth/authorization";import { getParentDashboard } from "../../lib/repositories/parent-pages.repository";import { ParentDashboardPage } from "../../components/parent-pages";
export const dynamic="force-dynamic";export const revalidate=0;export default async function Page({searchParams}:{searchParams:Promise<{child?:string}>}){const user=await requireParent(),{child}=await searchParams;return <ParentDashboardPage data={await getParentDashboard(user.userId,child).catch(notFoundOrThrow)}/>}
