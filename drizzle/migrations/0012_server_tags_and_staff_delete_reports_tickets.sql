alter table public.announcements add column server text not null default 'ambos' check (server in ('smiaup', 'cmiaup', 'ambos'));
alter table public.events add column server text not null default 'ambos' check (server in ('smiaup', 'cmiaup', 'ambos'));
alter table public.communities add column server text not null default 'ambos' check (server in ('smiaup', 'cmiaup', 'ambos'));
alter table public.market_listings add column server text not null default 'ambos' check (server in ('smiaup', 'cmiaup', 'ambos'));
alter table public.forum_topics add column server text not null default 'ambos' check (server in ('smiaup', 'cmiaup', 'ambos'));

grant delete on public.message_reports to authenticated;
create policy message_reports_delete on public.message_reports for delete to authenticated using ((select public.is_staff()));

grant delete on public.support_tickets to authenticated;
create policy support_tickets_delete on public.support_tickets for delete to authenticated using ((select public.is_staff()));