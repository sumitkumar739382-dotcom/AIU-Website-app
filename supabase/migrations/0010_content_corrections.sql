-- Migration 0010: Content corrections (event renames and Shri Nityanand Tiwari contact phone)

update public.events
set
  title = 'Vagmita (Hindi Elocution)',
  hindi_name = 'वाग्मिता (हिंदी भाषण)'
where id = 'lit-elocution-hindi';

update public.events
set
  title = 'Vaad Vivaad (Hindi Debate)',
  hindi_name = 'वाद-विवाद (हिंदी)'
where id = 'lit-debate-hindi';

update public.festival_contacts
set phone = '9415622085'
where id = 'contact_shri_nityanand_tiwari';
