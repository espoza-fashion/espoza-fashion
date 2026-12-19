-- Admin trash is reversible. It never queues attachments for disposal.
select cron.alter_job(job_id:=jobid,active:=false)
from cron.job where jobname='espoza-chat-cleanup';
