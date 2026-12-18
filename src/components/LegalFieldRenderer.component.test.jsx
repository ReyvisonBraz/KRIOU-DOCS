// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LegalFieldRenderer } from "./UI/legal-helpers";

afterEach(cleanup);

it("associa o rótulo e a mensagem de erro ao campo", () => {
  render(
    <LegalFieldRenderer
      fieldDef={{ key: "nome", label: "Nome completo", type: "text", required: true }}
      value=""
      onChange={vi.fn()}
      error="Informe o nome completo."
    />,
  );

  const input = screen.getByRole("textbox", { name: "Nome completo*" });
  const error = screen.getByRole("alert");
  expect(input).toHaveAttribute("aria-required", "true");
  expect(input).toHaveAttribute("aria-invalid", "true");
  expect(input).toHaveAttribute("aria-describedby", error.id);
  expect(error).toHaveTextContent("Informe o nome completo.");
});

it("abre a ajuda contextual e permite fechá-la com Escape", () => {
  render(
    <LegalFieldRenderer
      fieldDef={{ key: "cpf", label: "CPF", type: "cpf", hint: "Confira os 11 dígitos." }}
      value=""
      onChange={vi.fn()}
    />,
  );

  const helpButton = screen.getByRole("button", { name: "Ajuda: CPF" });
  fireEvent.click(helpButton);
  expect(screen.getByRole("region", { name: "Ajuda para CPF" })).toHaveTextContent("Confira os 11 dígitos.");
  expect(helpButton).toHaveAttribute("aria-expanded", "true");

  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("region", { name: "Ajuda para CPF" })).toBeNull();
  expect(helpButton).toHaveAttribute("aria-expanded", "false");
});

it("sugere maiúsculas iniciais em nomes sem alterar o valor até a confirmação", () => {
  const onChange = vi.fn();
  render(
    <LegalFieldRenderer
      fieldDef={{ key: "vendedor_nome", label: "Nome completo", type: "text", personName: true }}
      value="ana da silva"
      onChange={onChange}
    />,
  );

  const input = screen.getByRole("textbox", { name: "Nome completo" });
  expect(input).toHaveValue("ana da silva");
  expect(input).toHaveAttribute("autocapitalize", "words");
  expect(screen.getByText("Ana da Silva")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Usar sugestão de nome: Ana da Silva" }));
  expect(onChange).toHaveBeenCalledWith("vendedor_nome", "Ana da Silva");
});
