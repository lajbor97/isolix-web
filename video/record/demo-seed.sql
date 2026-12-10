-- =====================================================================
-- Isolix – ukázková firma pro video na webu (VYMYŠLENÁ data)
-- Firma „Muster Isolierungen AG“, účty @demo.isolix.ch.
-- Hesla jsou v video/record/demo.env (není v gitu). Spouští se přes
-- `node video/record/seed.mjs` (dosadí hesla) nebo ručně v SQL Editoru
-- po nahrazení __PW_*__.
-- Smazání všeho: viz demo-unseed.sql
-- =====================================================================
do $$
declare
  v_co uuid;
  v_boss uuid; v_w1 uuid; v_w2 uuid; v_w3 uuid;
  u record;
begin
  if exists (select 1 from public.companies where name = 'Muster Isolierungen AG') then
    raise exception 'Demo firma už existuje – nejdřív demo-unseed.sql';
  end if;

  -- účty (rovnou potvrzené, heslo bcrypt)
  for u in select * from (values
      ('daniel.muster@demo.isolix.ch', '__PW_BOSS__'),
      ('marco.keller@demo.isolix.ch',  '__PW_W1__'),
      ('luca.brunner@demo.isolix.ch',  '__PW_W2__'),
      ('sven.frei@demo.isolix.ch',     '__PW_W3__')) t(email, pw)
  loop
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                            confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
            u.email, extensions.crypt(u.pw, extensions.gen_salt('bf')), now(),
            '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    select gen_random_uuid(), x.id, x.id::text,
           jsonb_build_object('sub', x.id::text, 'email', x.email, 'email_verified', true), 'email', now(), now(), now()
    from auth.users x where x.email = u.email;
  end loop;

  select id into v_boss from auth.users where email = 'daniel.muster@demo.isolix.ch';
  select id into v_w1 from auth.users where email = 'marco.keller@demo.isolix.ch';
  select id into v_w2 from auth.users where email = 'luca.brunner@demo.isolix.ch';
  select id into v_w3 from auth.users where email = 'sven.frei@demo.isolix.ch';

  v_co := public.admin_create_company('Muster Isolierungen AG', 'daniel.muster@demo.isolix.ch', 'Daniel Muster');
  update public.companies set settings = settings || jsonb_build_object('canton', 'ZH', 'obHide', true) where id = v_co;
  update public.company_admin set plan = 'free', note = 'Demo firma pro video na webu (vymyšlená data)' where company_id = v_co;
  update public.profiles set lang = 'de' where id = v_boss;
  insert into public.profiles (id, company_id, full_name, role, lang) values
    (v_w1, v_co, 'Marco Keller', 'worker', 'de'),
    (v_w2, v_co, 'Luca Brunner', 'worker', 'de'),
    (v_w3, v_co, 'Sven Frei', 'worker', 'de');

  -- stavby
  insert into public.sites (id, company_id, name, objekt, auftraggeber, adresa, datum, kind, created_by, plan_from, plan_to) values
    ('demo_s_seefeld',   v_co, 'Wohnüberbauung Seefeld', 'Haus A + B, 24 Wohnungen', 'Sanitär Huber AG', 'Seefeldstrasse 120, 8008 Zürich', current_date - 21, 'san', v_boss, current_date - 21, current_date + 30),
    ('demo_s_lindenhof', v_co, 'Schulhaus Lindenhof', 'Turnhalle, Heizzentrale', 'Gebäudetechnik Meier GmbH', 'Lindenweg 4, 8400 Winterthur', current_date - 14, 'hz', v_boss, current_date - 14, current_date + 20),
    ('demo_s_wiesental', v_co, 'Hallenbad Wiesental', 'Technikraum UG', 'Bad + Wärme AG', 'Wiesentalstrasse 33, 8610 Uster', current_date - 7, 'san', v_boss, current_date - 7, current_date + 45),
    ('demo_s_buelach',   v_co, 'Pflegezentrum Bülach', 'Neubau Trakt C', 'Haustechnik Steiner AG', 'Spitalstrasse 9, 8180 Bülach', current_date - 30, 'san', v_boss, current_date - 30, current_date + 10),
    ('demo_s_altstetten',v_co, 'Bürohaus Altstetten', 'Lüftung 3. OG', 'Klima Partner AG', 'Hohlstrasse 500, 8048 Zürich', current_date + 5, 'luft', v_boss, current_date + 5, current_date + 40);

  insert into public.site_members (site_id, user_id, company_id, added_by) values
    ('demo_s_seefeld', v_w1, v_co, v_boss), ('demo_s_seefeld', v_w2, v_co, v_boss),
    ('demo_s_lindenhof', v_w1, v_co, v_boss), ('demo_s_lindenhof', v_w3, v_co, v_boss),
    ('demo_s_wiesental', v_w2, v_co, v_boss), ('demo_s_wiesental', v_w3, v_co, v_boss),
    ('demo_s_buelach', v_w1, v_co, v_boss), ('demo_s_buelach', v_w2, v_co, v_boss), ('demo_s_buelach', v_w3, v_co, v_boss);

  insert into public.site_parts (id, site_id, company_id, name, sort) values
    ('demo_p_sf_ug', 'demo_s_seefeld', v_co, 'UG Technik', 0),
    ('demo_p_sf_a',  'demo_s_seefeld', v_co, 'Haus A', 1),
    ('demo_p_sf_b',  'demo_s_seefeld', v_co, 'Haus B', 2),
    ('demo_p_lh_hz', 'demo_s_lindenhof', v_co, 'Heizzentrale', 0),
    ('demo_p_lh_th', 'demo_s_lindenhof', v_co, 'Turnhalle', 1),
    ('demo_p_wt_ug', 'demo_s_wiesental', v_co, 'Technikraum', 0),
    ('demo_p_bu_c',  'demo_s_buelach', v_co, 'Trakt C', 0);

  -- Ausmass
  insert into public.measure_rows (id, site_id, part_id, company_id, system, dim, meter, counts, material, created_by, updated_by, created_at, updated_at) values
    ('demo_r01', 'demo_s_seefeld', 'demo_p_sf_ug', v_co, 'KW',  '54/40', 18.50, '{"b90":6,"t":2,"absch":4}', 'PIR+PVC', v_w1, v_w1, now() - interval '9 days', now() - interval '9 days'),
    ('demo_r02', 'demo_s_seefeld', 'demo_p_sf_ug', v_co, 'WW',  '42/40', 16.00, '{"b90":5,"b45":2,"t":1,"absch":2}', 'PIR+PVC', v_w1, v_w1, now() - interval '9 days', now() - interval '9 days'),
    ('demo_r03', 'demo_s_seefeld', 'demo_p_sf_ug', v_co, 'WWZ', '22/30', 22.00, '{"b90":8,"red":2}', 'PIR', v_w2, v_w2, now() - interval '8 days', now() - interval '8 days'),
    ('demo_r04', 'demo_s_seefeld', 'demo_p_sf_a',  v_co, 'KW',  '28/20', 46.00, '{"b90":14,"t":6,"ausk":3}', 'Armaflex', v_w2, v_w2, now() - interval '6 days', now() - interval '6 days'),
    ('demo_r05', 'demo_s_seefeld', 'demo_p_sf_a',  v_co, 'WW',  '28/30', 41.50, '{"b90":12,"t":5,"absch":6}', 'PIR', v_w1, v_w1, now() - interval '6 days', now() - interval '6 days'),
    ('demo_r06', 'demo_s_seefeld', 'demo_p_sf_b',  v_co, 'KW',  '35/20', 12.00, '{"b90":3,"hane":1}', 'Armaflex', v_w1, v_w1, now() - interval '2 days', now() - interval '2 days'),
    ('demo_r07', 'demo_s_lindenhof', 'demo_p_lh_hz', v_co, 'HZ', '76/50', 24.00, '{"b90":6,"t":3,"sta":2,"absch":4}', 'WOOL', v_w3, v_w3, now() - interval '10 days', now() - interval '10 days'),
    ('demo_r08', 'demo_s_lindenhof', 'demo_p_lh_hz', v_co, 'HZ', '54/40', 31.50, '{"b90":9,"b45":4,"t":2,"red":2}', 'PIR+PVC', v_w3, v_w3, now() - interval '7 days', now() - interval '7 days'),
    ('demo_r09', 'demo_s_lindenhof', 'demo_p_lh_th', v_co, 'HZ', '35/30', 58.00, '{"b90":16,"t":4,"absch":8}', 'PIR', v_w1, v_w1, now() - interval '4 days', now() - interval '4 days'),
    ('demo_r10', 'demo_s_wiesental', 'demo_p_wt_ug', v_co, 'KW', '89/40', 14.00, '{"b90":4,"t":2,"entl":1}', 'PIR+PVC', v_w2, v_w2, now() - interval '5 days', now() - interval '5 days'),
    ('demo_r11', 'demo_s_wiesental', 'demo_p_wt_ug', v_co, 'WW', '64/40', 19.50, '{"b90":6,"b45":2,"absch":3}', 'PIR+PVC', v_w3, v_w3, now() - interval '3 days', now() - interval '3 days'),
    ('demo_r12', 'demo_s_wiesental', 'demo_p_wt_ug', v_co, 'WWZ', '28/30', 27.00, '{"b90":7,"t":3}', 'Armaflex', v_w3, v_w3, now() - interval '1 days', now() - interval '1 days'),
    ('demo_r13', 'demo_s_buelach', 'demo_p_bu_c', v_co, 'KW', '42/30', 63.00, '{"b90":18,"t":7,"ausk":5,"absch":6}', 'PIR', v_w1, v_w1, now() - interval '12 days', now() - interval '12 days'),
    ('demo_r14', 'demo_s_buelach', 'demo_p_bu_c', v_co, 'WW', '42/30', 59.50, '{"b90":17,"t":6,"absch":6}', 'PIR', v_w2, v_w2, now() - interval '12 days', now() - interval '12 days'),
    ('demo_r15', 'demo_s_buelach', 'demo_p_bu_c', v_co, 'HZ', '22/20', 88.00, '{"b90":24,"b45":6,"red":4}', 'Armaflex', v_w3, v_w3, now() - interval '11 days', now() - interval '11 days');

  -- Brandschutz
  insert into public.sites (id, company_id, name, objekt, auftraggeber, adresa, datum, kind, created_by, plan_from, plan_to) values
    ('demo_s_spital', v_co, 'Spital Limmattal Trakt B', 'Brandabschottungen UG–2. OG', 'Elektro Brunner AG', 'Urdorferstrasse 100, 8952 Schlieren', current_date - 10, 'bs', v_boss, current_date - 10, current_date + 25);
  insert into public.site_members (site_id, user_id, company_id, added_by) values ('demo_s_spital', v_w1, v_co, v_boss), ('demo_s_spital', v_w2, v_co, v_boss);
  insert into public.bs_rows (id, site_id, company_id, bereich, e, d, lage, inhalt, laenge, breite, o, stk, schott, sort, created_by, updated_by, created_at, updated_at) values
    ('demo_b01','demo_s_spital',v_co,'UG Technik',true,false,'W','Kabeltrasse','40','10','','1','S-001',1,v_w1,v_w1,now()-interval '6 days',now()-interval '6 days'),
    ('demo_b02','demo_s_spital',v_co,'UG Technik',true,false,'D','Kabelbündel','20','15','','2','S-002',2,v_w1,v_w1,now()-interval '6 days',now()-interval '6 days'),
    ('demo_b03','demo_s_spital',v_co,'UG Technik',false,true,'W','Rohr PP','','','110','3','S-003',3,v_w2,v_w2,now()-interval '5 days',now()-interval '5 days'),
    ('demo_b04','demo_s_spital',v_co,'EG Korridor',true,false,'D','Kabeltrasse','60','10','','1','S-004',4,v_w2,v_w2,now()-interval '4 days',now()-interval '4 days'),
    ('demo_b05','demo_s_spital',v_co,'EG Korridor',false,true,'W','Rohr Stahl','','','54','2','S-005',5,v_w1,v_w1,now()-interval '3 days',now()-interval '3 days'),
    ('demo_b06','demo_s_spital',v_co,'1. OG Station',true,false,'W','Leerrohre','30','30','','1','S-006',6,v_w1,v_w1,now()-interval '2 days',now()-interval '2 days'),
    ('demo_b07','demo_s_spital',v_co,'1. OG Station',false,true,'B','Rohr PE','','','90','2','S-007',7,v_w2,v_w2,now()-interval '1 days',now()-interval '1 days'),
    ('demo_b08','demo_s_spital',v_co,'2. OG Labor',true,false,'D','Kabeltrasse','50','10','','1','S-008',8,v_w1,v_w1,now()-interval '1 days',now()-interval '1 days');

  -- hodiny: poslední 2 týdny (Po–Pá, bez dneška)
  insert into public.work_days (user_id, day, company_id, type, time_from, time_to, travel_from, travel_to, site_id)
  select w.uid, d::date, v_co, 'work', '07:00', '16:45', '16:50', '17:25', w.site
  from generate_series(current_date - 14, current_date - 1, interval '1 day') d
  cross join (values (v_w1, 'demo_s_seefeld'), (v_w2, 'demo_s_buelach'), (v_w3, 'demo_s_lindenhof')) w(uid, site)
  where extract(isodow from d) < 6;
end $$;
