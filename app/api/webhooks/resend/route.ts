import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

function decodeSecret(value:string){const raw=value.startsWith("whsec_")?value.slice(6):value;return Uint8Array.from(atob(raw),c=>c.charCodeAt(0));}
async function validSignature(body:string, secret:string, id:string, timestamp:string, signature:string){
  const age=Math.abs(Date.now()/1000-Number(timestamp)); if(!Number.isFinite(age)||age>300)return false;
  const key=await crypto.subtle.importKey("raw",decodeSecret(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const mac=await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(id+"."+timestamp+"."+body));
  const bytes=new Uint8Array(mac); let binary=""; for(let i=0;i<bytes.length;i++) binary+=String.fromCharCode(bytes[i]); const expected=btoa(binary);
  return signature.split(" ").some(part=>{const v=part.split(",");return v.length===2&&v[0]==="v1"&&v[1]===expected;});
}
export async function POST(req:NextRequest){
  const secret=process.env.RESEND_WEBHOOK_SECRET, apiKey=process.env.RESEND_API_KEY, url=process.env.NEXT_PUBLIC_SUPABASE_URL, service=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!secret||!apiKey||!url||!service)return NextResponse.json({error:"Email integration is not configured"},{status:500});
  const raw=await req.text(), id=req.headers.get("svix-id")||"", ts=req.headers.get("svix-timestamp")||"", sig=req.headers.get("svix-signature")||"";
  if(!id||!ts||!sig||!(await validSignature(raw,secret,id,ts,sig)))return NextResponse.json({error:"Invalid webhook signature"},{status:401});
  const event=JSON.parse(raw); if(event.type!=="email.received")return NextResponse.json({received:true});
  const data=event.data||{}, emailId=data.email_id; if(!emailId)return NextResponse.json({error:"Missing email id"},{status:400});
  const detailRes=await fetch("https://api.resend.com/emails/receiving/"+encodeURIComponent(emailId),{headers:{Authorization:"Bearer "+apiKey,"User-Agent":"TrystPilot/1.0"}});
  if(!detailRes.ok){const providerError=(await detailRes.text()).slice(0,1500);return NextResponse.json({error:"Could not retrieve received email",resend_status:detailRes.status,resend_error:providerError||detailRes.statusText},{status:502});}
  const detail=await detailRes.json();
  const recipients=(detail.to||data.to||[]).map((x:string)=>String(x).toLowerCase());
  const mailbox=recipients.includes("support@trystpilot.co.uk")?"support":recipients.includes("admin@trystpilot.co.uk")?"admin":null;
  if(!mailbox)return NextResponse.json({ignored:true});
  const from=String(detail.from||data.from||"");
  const match=from.match(/^(.*?)\\s*<([^>]+)>$/), fromEmail=(match?match[2]:from).trim().toLowerCase(), fromName=match?match[1].replace(/^["']|["']$/g,"").trim():null;
  const subject=String(detail.subject||data.subject||"(no subject)").slice(0,998);
  const db=createClient(url,service,{auth:{persistSession:false}});
  const headers=(detail.headers||{}) as Record<string,string>;
  const inReplyTo=String(headers["in-reply-to"]||headers["In-Reply-To"]||detail.in_reply_to||"").replace(/[<>]/g,"").trim();
  const references=String(headers.references||headers.References||detail.references||"").split(/\\s+/).map(value=>value.replace(/[<>]/g,"").trim()).filter(Boolean);
  let threadId:string|null=null;
  const replyIds=[inReplyTo,...references].filter(Boolean);
  if(replyIds.length){
    const {data:prior}=await db.from("email_messages").select("thread_id").in("provider_email_id",replyIds).order("created_at",{ascending:false}).limit(1).maybeSingle();
    threadId=prior?.thread_id||null;
  }
  if(threadId){
    const {error:updateError}=await db.from("email_threads").update({unread:true,last_message_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",threadId);
    if(updateError)return NextResponse.json({error:updateError.message},{status:500});
  }else{
    const {data:thread,error:threadError}=await db.from("email_threads").insert({mailbox,from_email:fromEmail,from_name:fromName,subject,unread:true,last_message_at:new Date().toISOString()}).select("id").single();
    if(threadError)return NextResponse.json({error:threadError.message},{status:500});
    threadId=thread.id;
  }
  const {error}=await db.from("email_messages").insert({thread_id:threadId,direction:"inbound",from_email:fromEmail,to_email:recipients,cc:detail.cc||[],subject,text_body:detail.text||null,html_body:detail.html||null,provider_email_id:emailId,in_reply_to:inReplyTo||null,attachments:detail.attachments||[]});
  if(error)return NextResponse.json({error:error.message},{status:500});
  return NextResponse.json({received:true,threaded:!!replyIds.length});
}