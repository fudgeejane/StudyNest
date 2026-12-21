import { ArrowUpDown, Search, SlidersHorizontal, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { CATEGORIES, SORT_OPTIONS, SUBJECTS } from '@/lib/constants'

const ALL = 'all'

function FilterSelect({ value, onChange, placeholder, options, ariaLabel, className }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={ariaLabel} className={className}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{placeholder}</SelectItem>
        {options.map((option) => (
          <SelectItem key={option} value={option}>
            {option}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/**
 * Search, subject, category and sort controls for the Browse page.
 * Values use "all" for "no filter" because Radix Select doesn't allow empty values.
 */
export default function NoteFilters({
  search,
  onSearchChange,
  subject,
  onSubjectChange,
  category,
  onCategoryChange,
  sort,
  onSortChange,
  onReset,
  hasActiveFilters = false,
}) {
  return (
    <div className="">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search notes by title or subject…"
            aria-label="Search notes"
            className="h-11 pl-10 pr-10"
          />
          {search ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:flex lg:items-center">
          <FilterSelect
            value={subject}
            onChange={onSubjectChange}
            placeholder="All subjects"
            options={SUBJECTS}
            ariaLabel="Filter by subject"
            className="col-span-1 lg:w-[185px]"
          />
          <FilterSelect
            value={category}
            onChange={onCategoryChange}
            placeholder="All categories"
            options={CATEGORIES}
            ariaLabel="Filter by category"
            className="col-span-1 lg:w-[175px]"
          />
          <Select value={sort} onValueChange={onSortChange}>
            <SelectTrigger
              aria-label="Sort notes"
              className="col-span-2 sm:col-span-1 lg:w-[180px]"
            >
              <ArrowUpDown className="h-4 w-4 shrink-0 text-muted-foreground" />
              <SelectValue placeholder="Sort" />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      
    </div>
  )
}

export { ALL }
