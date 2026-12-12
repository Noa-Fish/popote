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
  placeholder?: string;
}

export function IngredientAutocomplete({
  ingredientCatalog,
  onSelect,
  placeholder = "Ajouter un ingrédient…",
}: IngredientAutocompleteProps) {
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);

  const grouped = useMemo(() => {
    const q = normalizeText(value.trim());
    const matches = [...ingredientCatalog.values()]
      .filter((ing) => !q || ing.searchKey.includes(q))
      .sort((a, b) => {
        if (q) {
          const aStarts = a.searchKey.startsWith(q) ? 0 : 1;
          const bStarts = b.searchKey.startsWith(q) ? 0 : 1;
          if (aStarts !== bStarts) return aStarts - bStarts;
        }
        return a.name.localeCompare(b.name, "fr");
      })
      .slice(0, 80);

    const map = new Map<IngredientDepartment, CatalogIngredient[]>(
      INGREDIENT_DEPARTMENTS.map((dept) => [dept, []])
    );
    for (const m of matches) {
      map.get(m.category)?.push(m);
    }
    return map;
  }, [ingredientCatalog, value]);

  const hasResults = INGREDIENT_DEPARTMENTS.some((dept) => (grouped.get(dept)?.length ?? 0) > 0);

  return (
    <div className={styles.picker}>
      <input
        type="search"
        className={styles.input}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder={placeholder}
        autoComplete="off"
      />

      {open && hasResults ? (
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
        </div>
      ) : null}
    </div>
  );
}
