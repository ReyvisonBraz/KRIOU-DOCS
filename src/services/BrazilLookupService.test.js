import { afterEach, describe, expect, it, vi } from "vitest";
import { lookupCep, clearCepLookupCache, lookupCnpj, clearCnpjLookupCache } from "./BrazilLookupService";

describe("BrazilLookupService.lookupCep", () => {
  afterEach(() => {
    clearCepLookupCache();
    vi.unstubAllGlobals();
  });

  it("retorna null para CEPs incompletos sem chamar fetch", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await lookupCep("0100")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("consulta ViaCEP primeiro e guarda em cache", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        cep: "01001-000",
        logradouro: "Praça da Sé",
        bairro: "Sé",
        localidade: "São Paulo",
        uf: "SP",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const first = await lookupCep("01001-000");
    const second = await lookupCep("01001000");

    expect(first).toEqual({
      cep: "01001-000",
      logradouro: "Praça da Sé",
      bairro: "Sé",
      cidade: "São Paulo",
      uf: "SP",
      cidadeUf: "São Paulo, SP",
      enderecoBase: "Praça da Sé, Sé",
    });
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("faz fallback para BrasilAPI quando ViaCEP falha ou retorna erro", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ erro: true }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          cep: "66010000",
          street: "Avenida Presidente Vargas",
          neighborhood: "Campina",
          city: "Belém",
          state: "PA",
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const result = await lookupCep("66010-000");
    expect(result).toMatchObject({
      cep: "66010-000",
      cidadeUf: "Belém, PA",
      enderecoBase: "Avenida Presidente Vargas, Campina",
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("BrazilLookupService.lookupCnpj", () => {
  afterEach(() => {
    clearCnpjLookupCache();
    vi.unstubAllGlobals();
  });

  it("retorna null para CNPJs incompletos sem chamar fetch", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await lookupCnpj("11222")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("normaliza dados da BrasilAPI, sinaliza situação ATIVA/INAPTA e usa cache", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        razao_social: "EMPRESA EXEMPLO LTDA",
        nome_fantasia: "EXEMPLO",
        descricao_situacao_cadastral: "BAIXADA",
        descricao_tipo_de_logradouro: "AVENIDA",
        logradouro: "PAULISTA",
        numero: "1000",
        bairro: "BELA VISTA",
        municipio: "SAO PAULO",
        uf: "SP",
        cep: "01310100",
        ddd_telefone_1: "1133334444",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const first = await lookupCnpj("11.222.333/0001-81");
    const second = await lookupCnpj("11222333000181");

    expect(first).toMatchObject({
      cnpj: "11.222.333/0001-81",
      razaoSocial: "EMPRESA EXEMPLO LTDA",
      ativa: false,
      situacaoCadastral: "BAIXADA",
      cidadeUf: "SAO PAULO, SP",
      enderecoBase: "AVENIDA PAULISTA, 1000, BELA VISTA",
    });
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
