-- Rode este script uma vez no Supabase: SQL Editor > New query > Run

create table public.produtos (
  id         bigint generated always as identity primary key,  -- o banco numera sozinho
  nome       text not null check (char_length(trim(nome)) between 1 and 100),
  descricao  text not null default '' check (char_length(descricao) <= 500),
  preco      numeric(10,2) not null check (preco >= 0),
  criado_em  timestamptz not null default now()
);

-- RLS ligado e sem nenhuma política: a chave pública não lê nem grava nada.
-- Só o back-end, que usa a chave secreta, consegue acessar a tabela.
alter table public.produtos enable row level security;

-- Permissão da API do Supabase para o papel usado pela chave secreta
grant select, insert, update, delete on public.produtos to service_role;

-- Dois produtos de exemplo
insert into public.produtos (nome, descricao, preco) values
  ('Teclado mecânico', 'Teclado ABNT2 com switches azuis', 189.90),
  ('Mouse sem fio',    'Mouse óptico de 1600 DPI',          79.50);
