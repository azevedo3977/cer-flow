/*
  # Fix Function Search Path Issues

  ## Summary
  This migration fixes security vulnerabilities related to function search paths.
  Functions with mutable search_paths can be exploited for SQL injection attacks.

  ## Changes
  - Set explicit search_path for generate_numero_rapport function
  - Set explicit search_path for update_updated_at_column function

  ## Security Notes
  Using SECURITY DEFINER with SET search_path prevents malicious users from
  manipulating the search path to inject malicious code.
*/

-- Fix search_path for generate_numero_rapport function
ALTER FUNCTION public.generate_numero_rapport()
SET search_path = public, pg_temp;

-- Fix search_path for update_updated_at_column function
ALTER FUNCTION public.update_updated_at_column()
SET search_path = public, pg_temp;