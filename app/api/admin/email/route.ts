import { NextRequest,NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
export const dynamic="force-dynamic";
async function staff(){
 const db=await createClient(); const {data:{user}}=await db.auth.getUser(); if(!user)return {db,user:null,role:null};
 const {data:role}=await db.from("admin_roles").select("role").eq("user_id",user.id).maybeSingle();
 return {db,user,role:role?.role||null};
}
export async function GET(req:NextRequest){
 const {db,user,role}=await staff(); if(!user)return NextResponse.json({error:"Unauthorised"},{status:401}); if(!["admin","manager","moderator"].includes(role||""))return NextResponse.json({error:"Forbidden"},{status:403});
 const mailbox=req.nextUrl.searchParams.get("mailbox")||"support"; if(!["support","admin"].includes(mailbox))return NextResponse.json({error:"Invalid mailbox"},{status:400});
 const threadId=req.nextUrl.searchParams.get("thread");
 if(threadId){const {data,error}=await db.from("email_messages").select("*").eq("thread_id",threadId).order("created_at");if(error)return NextResponse.json({error:error.message},{status:500});await db.from("email_threads").update({unread:false}).eq("id",threadId);return NextResponse.json({messages:data||[]});}
 const {data,error}=await db.from("email_threads").select("*").eq("mailbox",mailbox).order("last_message_at",{ascending:false}).limit(100);
 if(error)return NextResponse.json({error:error.message},{status:500});return NextResponse.json({threads:data||[]});
}
export async function POST(req:NextRequest){
 const {db,user,role}=await staff();if(!user)return NextResponse.json({error:"Unauthorised"},{status:401});if(!["admin","manager","moderator"].includes(role||""))return NextResponse.json({error:"Forbidden"},{status:403});
 const {thread_id,text}=await req.json();if(typeof thread_id!=="string"||typeof text!=="string"||!text.trim()||text.length>12000)return NextResponse.json({error:"Invalid reply"},{status:400});
 const {data:thread,error:threadError}=await db.from("email_threads").select("*").eq("id",thread_id).single();if(threadError||!thread)return NextResponse.json({error:"Thread not found"},{status:404});
 const from=thread.mailbox==="support"?"support@trystpilot.co.uk":"admin@trystpilot.co.uk",key=process.env.RESEND_API_KEY;if(!key)return NextResponse.json({error:"Resend is not configured"},{status:500});
 const {data:previous}=await db.from("email_messages").select("provider_email_id").eq("thread_id",thread_id).not("provider_email_id","is",null).order("created_at",{ascending:false}).limit(1).maybeSingle();
 const signature="Kind regards,\n"+(thread.mailbox==="support"?"TrystPilot Support Team":"TrystPilot Admin Team")+"\n\nReal experiences. Better decisions.\nhttps://www.trystpilot.co.uk";
 const messageWithSignature=text.trim()+"\n\n"+signature;
 const sent=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({from:"TrystPilot <"+from+">",to:[thread.from_email],subject:thread.subject.startsWith("Re:")?thread.subject:"Re: "+thread.subject,text:messageWithSignature,headers:previous?.provider_email_id?{"In-Reply-To":previous.provider_email_id,"References":previous.provider_email_id}:undefined})});
 const result=await sent.json();if(!sent.ok)return NextResponse.json({error:result.message||"Could not send reply"},{status:502});
 const {error}=await db.from("email_messages").insert({thread_id,direction:"outbound",from_email:from,to_email:[thread.from_email],subject:thread.subject,text_body:messageWithSignature,provider_email_id:result.id||null,in_reply_to:previous?.provider_email_id||null});
 if(error)return NextResponse.json({error:error.message},{status:500});
 await db.from("email_threads").update({unread:false,last_message_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",thread_id);
 return NextResponse.json({sent:true});
}
export async function PATCH(req:NextRequest){
 const {db,user,role}=await staff();if(!user)return NextResponse.json({error:"Unauthorised"},{status:401});if(!["admin","manager","moderator"].includes(role||""))return NextResponse.json({error:"Forbidden"},{status:403});
 const {thread_id,status,unread}=await req.json();if(typeof thread_id!=="string")return NextResponse.json({error:"Invalid thread"},{status:400});
 const updates:any={};if(["open","closed","spam"].includes(status))updates.status=status;if(typeof unread==="boolean")updates.unread=unread;
 const {error}=await db.from("email_threads").update(updates).eq("id",thread_id);if(error)return NextResponse.json({error:error.message},{status:500});return NextResponse.json({updated:true});
}