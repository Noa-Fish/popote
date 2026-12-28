import { useMemo, useState } from "react";
import { SmartImage } from "../../../components/ui/SmartImage";
import {
  INGREDIENT_DEPARTMENTS,
  type CatalogIngredient,
  type IngredientDepartment,
} from "../../../domain/models/ingredient";
import { normalizeText } from "../../../domain/services/textNormalizer";
import styles from "./IngredientAutocomplete.module.css";

interface IngredientAutocompleteProps {
  ingredientCatalog: Map<string, CatalogIngredient>;
  onSelect: (ing: CatalogIngredient) => void;
  onSubmitFreeText?: (raw: string) => void;
  placeholder?: string;
  disabled?: boolean;
  inputId?: string;
}

export function IngredientAutocomplete({
  ingredientCatalog,
  onSelect,
  onSubmitFreeText,
  placeholder = "Ajouter un ingrédient…",
  disabled = false,
  inputId,
}: IngredientAutocompleteProps) {
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);

  const trimmed = value.trim();
  const normalizedQuery = normalizeText(trimmed);

  const { grouped, hasResults, hasExactMatch } = useMemo(() => {
    const matches = [...ingredientCatalog.values()]
      .filter((ing) => !normalizedQuery || ing.searchKey.includes(normalizedQuery))
      .sort((a, b) => {
        if (normalizedQuery) {
          const aStarts = a.searchKey.startsWith(normalizedQuery) ? 0 : 1;
          const bStarts = b.searchKey.startsWith(normalizedQuery) ? 0 : 1;
          if (aStarts !== bStarts) return aStarts - bStarts;
        }
        return a.name.localeCompare(b.name, "fr");
      })
      .slice(0, 80);

    const map = new Map<IngredientDepartment, CatalogIngredient[]>(
      INGREDIENT_DEPARTMENTS.map((dept) => [dept, []])
    );
    let exact = false;
    for (const m of matches) {
      map.get(m.category)?.push(m);
      if (normalizedQuery && m.searchKey === normalizedQuery) {
        exact = true;
      }
    }
    return {
      grouped: map,
      hasResults: matches.length > 0,
      hasExactMatch: exact,
    };
  }, [ingredientCatalog, normalizedQuery]);

  const showFreeTextOption = Boolean(onSubmitFreeText && trimmed.length >= 2 && !hasExactMatch);

  function handleFreeTextSubmit() {
    if (!onSubmitFreeText || !trimmed || disabled) return;
    onSubmitFreeText(trimmed);
    setValue("");
    setOpen(false);
  }

  return (
    <div className={styles.picker}>
      <input
        id={inputId}
        type="search"
        className={styles.input}
        value={value}
        disabled={disabled}
        onChange={(e) => {
          setValue(e.target.value);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && onSubmitFreeText && trimmed) {
            e.preventDefault();
            handleFreeTextSubmit();
          }
        }}
        onFocus={() => {
          if (!disabled) setOpen(true);
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder={placeholder}
        autoComplete="off"
      />

      {!disabled && open && (hasResults || showFreeTextOption) ? (
        <div className={styles.dropdown}>
          {INGREDIENT_DEPARTMENTS.map((dept) => {
            const list = grouped.get(dept) ?? [];
            if (list.length === 0) return null;
            return (
              <div key={dept}>
                <div className={styles.catHeader}>
                  {dept} ({list.length})
                </div>
                {list.map((m) => (
                  <button
                    key={m.id || m.name}
                    type="button"
                    className={styles.option}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      onSelect(m);
                      setValue("");
                      setOpen(false);
                    }}
                  >
                    {m.imageUrl || m.remoteImageUrl ? (
                      <SmartImage
                        src={m.imageUrl}
                        fallbackSrc={m.remoteImageUrl}
                        alt=""
                        className={styles.optionImg}
                      />
                    ) : null}
                    <span>{m.name}</span>
                  </button>
                ))}
              </div>
            );
          })}
          {showFreeTextOption ? (
            <button
              type="button"
              className={`${styles.option} ${styles.freeTextOption}`}
              onMouseDown={(e) => {
                e.preventDefault();
                handleFreeTextSubmit();
              }}
            >
              <span>+ Ajouter « {trimmed} »</span>
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
