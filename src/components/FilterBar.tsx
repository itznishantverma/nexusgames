import { Search, SlidersHorizontal, ChevronDown } from 'lucide-react';
import type { SortOption } from '../lib/types';

interface FilterBarProps {
  genres: string[];
  activeGenre: string;
  onGenreChange: (genre: string) => void;
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
}

const SORT_LABELS: Record<SortOption, string> = {
  popularity: 'Most Popular',
  rating: 'Highest Rated',
  release_date: 'Newest',
  title: 'A-Z',
};

export default function FilterBar({
  genres,
  activeGenre,
  onGenreChange,
  sortBy,
  onSortChange,
  searchQuery,
  onSearchChange,
}: FilterBarProps) {
  return (
    <div className="filter-bar">
      <div className="filter-search">
        <Search size={18} className="filter-search-icon" />
        <input
          type="text"
          placeholder="Search games..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="filter-search-input"
          aria-label="Search games"
        />
      </div>

      <div className="filter-controls">
        <div className="filter-genres" role="tablist" aria-label="Filter by genre">
          <button
            className={`filter-genre-btn ${activeGenre === 'All' ? 'active' : ''}`}
            onClick={() => onGenreChange('All')}
            role="tab"
            aria-selected={activeGenre === 'All'}
          >
            All
          </button>
          {genres.map((genre) => (
            <button
              key={genre}
              className={`filter-genre-btn ${activeGenre === genre ? 'active' : ''}`}
              onClick={() => onGenreChange(genre)}
              role="tab"
              aria-selected={activeGenre === genre}
            >
              {genre}
            </button>
          ))}
        </div>

        <div className="filter-sort">
          <SlidersHorizontal size={16} />
          <select
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value as SortOption)}
            className="filter-sort-select"
            aria-label="Sort games"
          >
            {Object.entries(SORT_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <ChevronDown size={14} className="filter-sort-chevron" />
        </div>
      </div>
    </div>
  );
}
