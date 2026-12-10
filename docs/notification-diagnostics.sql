select to_regclass('public.aq_messages') as messages_table,
       to_regclass('public.aq_chat_reads') as read_status_table,
       to_regprocedure('public.aq_chat_notifications()') as notifications_function,
       to_regprocedure('public.aq_chat_mark_read(bigint,uuid,uuid)') as mark_read_function;
NOTIFY pgrst, 'reload schema';
