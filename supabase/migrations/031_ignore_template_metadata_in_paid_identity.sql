-- O modelo preservado e metadados de revisão não representam partes do contrato.
CREATE OR REPLACE FUNCTION public.kriou_should_collect_identity_field(path TEXT, value JSONB)
RETURNS BOOLEAN AS $$
DECLARE
  sensitive_keywords CONSTANT TEXT[] := ARRAY[
    'nome',
    'name',
    'cpf',
    'rg',
    'cnpj',
    'documento',
    'identidade',
    'locador',
    'locatario',
    'locatário',
    'comprador',
    'vendedor',
    'contratante',
    'contratado',
    'outorgante',
    'outorgado',
    'proprietario',
    'proprietário',
    'inquilino',
    'parte',
    'responsavel',
    'responsável'
  ];
  non_identity_keywords CONSTANT TEXT[] := ARRAY[
    'endereco',
    'endereço',
    'logradouro',
    'bairro',
    'cidade',
    'estado',
    'uf',
    'cep',
    'numero',
    'número',
    'telefone',
    'email',
    'e-mail',
    'valor',
    'data',
    'prazo',
    'clausula',
    'cláusula',
    'descricao',
    'descrição',
    'observacao',
    'observação'
  ];
BEGIN
  IF split_part(path, '.', 1) = ANY(ARRAY['_templateSnapshot','_canvasFieldsFingerprint','_assistantReview','_disabledFields']) THEN RETURN FALSE; END IF;
  IF value IS NULL OR value = 'null'::jsonb THEN
    RETURN FALSE;
  END IF;

  IF jsonb_typeof(value) NOT IN ('string', 'number') THEN
    RETURN FALSE;
  END IF;

  IF trim(value #>> '{}') = '' THEN
    RETURN FALSE;
  END IF;

  IF NOT public.kriou_identity_path_has_any(path, sensitive_keywords) THEN
    RETURN FALSE;
  END IF;

  IF public.kriou_identity_path_has_any(path, non_identity_keywords) THEN
    RETURN FALSE;
  END IF;

  RETURN TRUE;
END;
$$ LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog, public;

