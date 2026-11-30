alter table email_jobs
drop constraint if exists email_jobs_delivery_mode_check;

alter table email_jobs
add constraint email_jobs_delivery_mode_check
check (delivery_mode in ('image_attachment', 'video_link', 'image_attachment_video_link'));
