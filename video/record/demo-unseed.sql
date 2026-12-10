-- Smaže ukázkovou firmu „Muster Isolierungen AG“ i její 4 účty @demo.isolix.ch.
-- Data firmy (stavby, Ausmass, hodiny…) zmizí kaskádou.
delete from public.companies where name = 'Muster Isolierungen AG';
delete from auth.users where email like '%@demo.isolix.ch';
