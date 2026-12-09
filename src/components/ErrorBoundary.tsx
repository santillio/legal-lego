"use client";

import { Component, type ReactNode } from "react";
import { useLang } from "./lang";

interface Props {
  /** Ключи localStorage, которые сбрасываются кнопкой (черновик, из-за которого всё упало). */
  storageKeys?: string[];
  children: ReactNode;
}

interface Labels {
  title: string;
  text: string;
  retry: string;
  reset: string;
}

class Boundary extends Component<Props & { labels: Labels }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error("Legal Lego: ошибка при отрисовке", error);
  }

  render() {
    const { labels, storageKeys, children } = this.props;
    if (!this.state.error) return children;
    const reset = () => {
      try { storageKeys?.forEach((k) => localStorage.removeItem(k)); } catch {}
      this.setState({ error: null });
    };
    return (
      <div className="crash" role="alert">
        <h2>{labels.title}</h2>
        <p>{labels.text}</p>
        <div className="crash-btns">
          <button type="button" onClick={() => this.setState({ error: null })}>{labels.retry}</button>
          {storageKeys?.length ? <button type="button" onClick={reset}>{labels.reset}</button> : null}
        </div>
      </div>
    );
  }
}

/**
 * Ошибка внутри блока не роняет страницу: вместо блока — объяснение и кнопки.
 * Черновик сохраняется в браузере, поэтому без сброса страница падала бы и после перезагрузки.
 */
export function ErrorBoundary(props: Props) {
  const { t } = useLang();
  const labels: Labels = {
    title: t("Не удалось показать документ"),
    text: t("Похоже, какое-то значение в анкете не получилось обработать. Исправьте последнее введённое значение и нажмите «Попробовать снова» или сбросьте черновик этого документа."),
    retry: t("Попробовать снова"),
    reset: t("Сбросить черновик"),
  };
  return <Boundary {...props} labels={labels} />;
}
