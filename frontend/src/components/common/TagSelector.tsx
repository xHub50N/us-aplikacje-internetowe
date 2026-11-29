import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Tag } from '../../api';
import { TagBadge } from './TagBadge';
import { Plus, Check, Search, Palette, X } from 'lucide-react';

interface TagSelectorProps {
  availableTags: Tag[];
  selectedTagIds: number[];
  onChange: (tagIds: number[]) => void;
  onCreateTag?: (name: string, color: string) => Promise<Tag | null>;
  disabled?: boolean;
}

const PRESET_COLORS = [
  '#ef4444', // Czerwony
  '#f97316', // Pomarańczowy
  '#f59e0b', // Bursztynowy
  '#10b981', // Szmaragdowy
  '#06b6d4', // Cyjan
  '#3b82f6', // Niebieski
  '#6366f1', // Indygo
  '#8b5cf6', // Fioletowy
  '#ec4899', // Różowy
  '#64748b', // Łupkowy
];

export const TagSelector: React.FC<TagSelectorProps> = ({
  availableTags,
  selectedTagIds,
  onChange,
  onCreateTag,
  disabled = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedColor, setSelectedColor] = useState(PRESET_COLORS[6]); // domyślnie indygo
  const [isCreating, setIsCreating] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setSearch('');
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const selectedTags = useMemo(
    () => availableTags.filter((t) => selectedTagIds.includes(t.id)),
    [availableTags, selectedTagIds]
  );

  const filteredTags = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return availableTags;
    return availableTags.filter((t) => t.name.toLowerCase().includes(q));
  }, [availableTags, search]);

  const exactMatchExists = useMemo(
    () => availableTags.some((t) => t.name.toLowerCase() === search.trim().toLowerCase()),
    [availableTags, search]
  );

  const toggleTag = (tagId: number) => {
    if (selectedTagIds.includes(tagId)) {
      onChange(selectedTagIds.filter((id) => id !== tagId));
    } else {
      onChange([...selectedTagIds, tagId]);
    }
  };

  const handleCreateNew = async () => {
    const trimmed = search.trim();
    if (!trimmed || !onCreateTag) return;
    setIsCreating(true);
    try {
      const newTag = await onCreateTag(trimmed, selectedColor);
      if (newTag) {
        onChange([...selectedTagIds, newTag.id]);
        setSearch('');
      }
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div ref={containerRef} style={{ position: 'relative', width: '100%' }}>
      {/* Kontener wybranych tagów + przycisk dodawania */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '6px',
          minHeight: '34px',
          padding: '4px 8px',
          backgroundColor: '#0b1120',
          border: '1px solid #273549',
          borderRadius: '8px',
        }}
      >
        {selectedTags.map((tag) => (
          <TagBadge
            key={tag.id}
            tag={tag}
            size="md"
            onRemove={disabled ? undefined : () => toggleTag(tag.id)}
          />
        ))}

        {!disabled && (
          <button
            type="button"
            onClick={() => {
              setIsOpen(!isOpen);
              setTimeout(() => inputRef.current?.focus(), 50);
            }}
            style={{
              background: 'none',
              border: '1px dashed #334155',
              borderRadius: '9999px',
              padding: '2px 8px',
              fontSize: '11px',
              color: '#94a3b8',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              transition: 'all 0.15s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = '#6366f1';
              e.currentTarget.style.color = '#f8fafc';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = '#334155';
              e.currentTarget.style.color = '#94a3b8';
            }}
          >
            <Plus size={12} />
            <span>Dodaj tag</span>
          </button>
        )}
      </div>

      {/* Rozwijane menu z wyszukiwarką i listą tagów */}
      {isOpen && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            width: '280px',
            backgroundColor: '#111827',
            border: '1px solid #1e293b',
            borderRadius: '8px',
            boxShadow: '0 12px 32px rgba(0, 0, 0, 0.6)',
            zIndex: 1060,
            overflow: 'hidden',
            animation: 'modalIn 0.15s ease',
          }}
        >
          {/* Szukajka */}
          <div
            style={{
              padding: '8px 10px',
              borderBottom: '1px solid #1e293b',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              backgroundColor: '#0b1120',
            }}
          >
            <Search size={14} color="#64748b" />
            <input
              ref={inputRef}
              type="text"
              placeholder="Filtruj lub wpisz nazwę tagu..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                width: '100%',
                background: 'transparent',
                border: 'none',
                outline: 'none',
                fontSize: '12px',
                color: '#f8fafc',
              }}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', padding: 0 }}
              >
                <X size={12} />
              </button>
            )}
          </div>

          {/* Lista istniejących tagów */}
          <div style={{ maxHeight: '180px', overflowY: 'auto', padding: '4px' }}>
            {filteredTags.length === 0 && !search && (
              <div style={{ padding: '12px', textAlign: 'center', fontSize: '11px', color: '#64748b' }}>
                Brak utworzonych tagów w tym projekcie.
              </div>
            )}

            {filteredTags.map((tag) => {
              const isSelected = selectedTagIds.includes(tag.id);
              return (
                <div
                  key={tag.id}
                  onClick={() => toggleTag(tag.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '6px 10px',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    backgroundColor: isSelected ? 'rgba(99, 102, 241, 0.15)' : 'transparent',
                    transition: 'background-color 0.1s',
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected) e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.04)';
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) e.currentTarget.style.backgroundColor = 'transparent';
                  }}
                >
                  <TagBadge tag={tag} size="sm" />
                  {isSelected && <Check size={14} color="#6366f1" />}
                </div>
              );
            })}
          </div>

          {/* Tworzenie nowego tagu jeśli wpisano frazę */}
          {onCreateTag && search.trim() && !exactMatchExists && (
            <div
              style={{
                padding: '8px 10px',
                borderTop: '1px solid #1e293b',
                backgroundColor: '#0b1120',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '8px' }}>
                <Palette size={12} color="#64748b" />
                <span style={{ fontSize: '10px', color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>
                  Wybierz kolor tagu:
                </span>
              </div>
              <div style={{ display: 'flex', gap: '6px', marginBottom: '8px', flexWrap: 'wrap' }}>
                {PRESET_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setSelectedColor(c)}
                    style={{
                      width: '18px',
                      height: '18px',
                      borderRadius: '50%',
                      backgroundColor: c,
                      border: selectedColor === c ? '2px solid #ffffff' : 'none',
                      cursor: 'pointer',
                      padding: 0,
                    }}
                  />
                ))}
              </div>
              <button
                type="button"
                disabled={isCreating}
                onClick={handleCreateNew}
                style={{
                  width: '100%',
                  padding: '5px 8px',
                  backgroundColor: '#6366f1',
                  border: 'none',
                  borderRadius: '6px',
                  color: '#ffffff',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: isCreating ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '4px',
                }}
              >
                <Plus size={13} />
                <span>Utwórz tag "{search.trim()}"</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
