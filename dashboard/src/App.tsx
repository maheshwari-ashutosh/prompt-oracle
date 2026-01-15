import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis
} from "recharts";
import {
  BarChart3,
  Compass,
  Copy,
  Filter,
  LayoutGrid,
  List,
  Moon,
  RefreshCw,
  Search,
  Sun,
  Sparkles,
  Tag,
  X
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger
} from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";

type PromptRecord = {
  title: string;
  tags: string[];
  category: string;
  initialPrompt: string;
  finalPrompt: string;
};

const FALLBACK_CATEGORIES = [
  "coding",
  "product",
  "writing",
  "research",
  "system-design",
  "other"
];

const EMPTY_STATE = {
  total: 0,
  categories: [] as Array<{ name: string; value: number }>,
  tags: [] as Array<{ name: string; value: number }>
};

function App() {
  const [records, setRecords] = useState<PromptRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [tagSearch, setTagSearch] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [tagMatchMode, setTagMatchMode] = useState<"all" | "any">("all");
  const [showAllTags, setShowAllTags] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<PromptRecord | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [theme, setTheme] = useState<"light" | "dark">("light");

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/prompts");
      if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`);
      }
      const payload = (await response.json()) as { records?: PromptRecord[] };
      const normalized = normalizeRecords(payload.records ?? []);
      setRecords(normalized);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load prompts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

  useEffect(() => {
    const stored = localStorage.getItem("po-theme");
    if (stored === "light" || stored === "dark") {
      setTheme(stored);
      return;
    }
    const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
    setTheme(prefersDark ? "dark" : "light");
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    localStorage.setItem("po-theme", theme);
  }, [theme]);

  const categories = useMemo(() => {
    const unique = new Set(records.map((record) => record.category).filter(Boolean));
    if (unique.size === 0) {
      return FALLBACK_CATEGORIES;
    }
    return Array.from(unique).sort();
  }, [records]);

  const tagOptions = useMemo(() => {
    const count = new Map<string, number>();
    for (const record of records) {
      for (const tag of record.tags) {
        count.set(tag, (count.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(count.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [records]);

  const visibleTags = useMemo(() => {
    const filtered = tagOptions.filter((tag) =>
      tag.name.toLowerCase().includes(tagSearch.trim().toLowerCase())
    );
    return showAllTags ? filtered : filtered.slice(0, 12);
  }, [tagOptions, tagSearch, showAllTags]);

  const filteredRecords = useMemo(() => {
    const searchValue = search.trim().toLowerCase();
    return records.filter((record) => {
      const matchesCategory = category === "all" || record.category === category;
      const matchesTags = selectedTags.length === 0
        || (tagMatchMode === "all"
          ? selectedTags.every((tag) => record.tags.includes(tag))
          : selectedTags.some((tag) => record.tags.includes(tag)));
      const matchesSearch = searchValue.length === 0
        || [record.title, record.initialPrompt, record.finalPrompt, record.category]
          .join(" ")
          .toLowerCase()
          .includes(searchValue);
      return matchesCategory && matchesTags && matchesSearch;
    });
  }, [records, category, selectedTags, search, tagMatchMode]);

  const metrics = useMemo(() => {
    if (records.length === 0) return EMPTY_STATE;
    const categoryCount = new Map<string, number>();
    const tagCount = new Map<string, number>();

    for (const record of records) {
      categoryCount.set(record.category, (categoryCount.get(record.category) ?? 0) + 1);
      for (const tag of record.tags) {
        tagCount.set(tag, (tagCount.get(tag) ?? 0) + 1);
      }
    }

    return {
      total: records.length,
      categories: Array.from(categoryCount.entries())
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value),
      tags: Array.from(tagCount.entries())
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 8)
    };
  }, [records]);

  const handleCopy = useCallback(async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success("Copied to clipboard");
    } catch {
      toast.error("Copy failed");
    }
  }, []);

  const addTag = useCallback((tag: string) => {
    const normalized = tag.trim().toLowerCase();
    if (!normalized) return;
    setSelectedTags((prev) => (prev.includes(normalized) ? prev : [...prev, normalized]));
    setTagSearch("");
  }, []);

  const removeTag = useCallback((tag: string) => {
    setSelectedTags((prev) => prev.filter((item) => item !== tag));
  }, []);

  return (
    <TooltipProvider>
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_hsl(var(--accent)/0.22),_transparent_45%),radial-gradient(circle_at_20%_20%,_hsl(var(--primary)/0.18),_transparent_40%),radial-gradient(circle_at_bottom,_hsl(var(--secondary)/0.6),_transparent_55%)]">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 py-10">
        <header className="relative overflow-hidden rounded-[24px] border bg-card/80 p-5 shadow-[0_30px_70px_-60px_rgba(6,78,73,0.8)] backdrop-blur">
          <div className="absolute inset-0 bg-[linear-gradient(120deg,_rgba(6,78,73,0.14),_rgba(251,146,60,0.2))]" />
          <div className="relative z-10 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-lg">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[10px] uppercase tracking-[0.24em] text-muted-foreground">
                    Prompt Observatory
                  </p>
                  <h1 className="text-xl font-semibold text-foreground sm:text-2xl">
                    A living archive of every refined prompt.
                  </h1>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                  aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                >
                  {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </Button>
                <Button variant="outline" size="sm" className="gap-2" onClick={() => void loadRecords()}>
                  <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                  Refresh
                </Button>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <StatCard
                label="Total prompts"
                value={metrics.total}
                icon={<Compass className="h-4 w-4" />}
              />
              <StatCard
                label="Distinct categories"
                value={metrics.categories.length}
                icon={<BarChart3 className="h-4 w-4" />}
              />
              <StatCard
                label="Active tags"
                value={tagOptions.length}
                icon={<Tag className="h-4 w-4" />}
              />
            </div>
          </div>
        </header>

        <Card className="border-none bg-transparent shadow-none">
          <Tabs defaultValue="prompts" className="w-full">
            <TabsList className="flex mb-6 grid w-max grid-cols-2 rounded-2xl bg-secondary/70 p-2 text-sm">
              <TabsTrigger value="prompts" className="rounded-xl">
                Prompts
              </TabsTrigger>
              <TabsTrigger value="analytics" className="rounded-xl">
                Analytics
              </TabsTrigger>
            </TabsList>

            <TabsContent value="prompts" className="space-y-6">
              <Card className="border border-border/80 bg-card/80 p-6 shadow-[0_30px_70px_-60px_rgba(25,67,58,0.7)]">
                <div className="flex flex-col gap-5">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Search titles, prompts, or strategy notes..."
                        className="pl-9"
                      />
                    </div>
                    <div className="w-full sm:w-56">
                      <Select value={category} onValueChange={setCategory}>
                        <SelectTrigger>
                          <SelectValue placeholder="Category" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All categories</SelectItem>
                          {categories.map((item) => (
                            <SelectItem key={item} value={item}>
                              {item}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex w-full items-center gap-2 sm:w-72">
                      <Filter className="h-4 w-4 text-muted-foreground" />
                      <Input
                        value={tagSearch}
                        onChange={(event) => setTagSearch(event.target.value)}
                        placeholder="Search tags"
                      />
                    </div>
                    {selectedTags.length > 0 && (
                      <div className="flex items-center gap-2 rounded-full border border-border/70 bg-secondary/60 p-1 text-xs">
                        <Button
                          variant={tagMatchMode === "all" ? "default" : "ghost"}
                          size="sm"
                          className="h-7 rounded-full px-3 text-xs"
                          onClick={() => setTagMatchMode("all")}
                        >
                          Match all
                        </Button>
                        <Button
                          variant={tagMatchMode === "any" ? "default" : "ghost"}
                          size="sm"
                          className="h-7 rounded-full px-3 text-xs"
                          onClick={() => setTagMatchMode("any")}
                        >
                          Match any
                        </Button>
                      </div>
                    )}
                  </div>

                  <Separator className="bg-border/80" />

                  {selectedTags.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {selectedTags.map((tag) => (
                        <Badge key={tag} variant="secondary" className="gap-1 pl-2 pr-1 text-xs">
                          {tag}
                          <button
                            type="button"
                            className="inline-flex h-4 w-4 items-center justify-center rounded-full text-muted-foreground transition hover:text-foreground"
                            onClick={() => removeTag(tag)}
                            aria-label={`Remove ${tag}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {visibleTags.map((tag) => {
                      const isSelected = selectedTags.includes(tag.name);
                      return (
                        <Button
                          key={tag.name}
                          variant={isSelected ? "default" : "secondary"}
                          className="h-8 rounded-full px-3 text-xs"
                          onClick={() => {
                            if (isSelected) {
                              removeTag(tag.name);
                            } else {
                              addTag(tag.name);
                            }
                          }}
                        >
                          {tag.name}
                        </Button>
                      );
                    })}
                    {tagOptions.length > 12 && (
                      <Button
                        variant="ghost"
                        className="h-8 rounded-full px-3 text-xs"
                        onClick={() => setShowAllTags((prev) => !prev)}
                      >
                        {showAllTags ? "Show less" : "Show more"}
                      </Button>
                    )}
                  </div>
                </div>
              </Card>

              <Card className="overflow-hidden border border-border/80 bg-card/80">
                <div className="border-b border-border/60 px-6 py-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-lg font-semibold">Prompt library</h2>
                      <p className="text-sm text-muted-foreground">
                        {filteredRecords.length} of {records.length} prompts shown
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center rounded-full border border-border/70 bg-secondary/60 p-1">
                        <Button
                          variant={viewMode === "list" ? "default" : "ghost"}
                          size="sm"
                          className="h-7 rounded-full px-3"
                          onClick={() => setViewMode("list")}
                        >
                          <List className="mr-1 h-4 w-4" />
                          List
                        </Button>
                        <Button
                          variant={viewMode === "grid" ? "default" : "ghost"}
                          size="sm"
                          className="h-7 rounded-full px-3"
                          onClick={() => setViewMode("grid")}
                        >
                          <LayoutGrid className="mr-1 h-4 w-4" />
                          Grid
                        </Button>
                      </div>
                      <Badge variant="outline" className="border-border/70 text-xs">
                        {loading ? "Syncing..." : error ? "Sync error" : "Live"}
                      </Badge>
                    </div>
                  </div>
                </div>
                {viewMode === "list" ? (
                  <div className="max-h-[520px] overflow-auto">
                    <Table>
                      <TableHeader className="sticky top-0 z-10 bg-card/95 backdrop-blur">
                        <TableRow className="border-b border-border/70">
                          <TableHead className="min-w-[200px] text-xs uppercase tracking-[0.2em] text-muted-foreground">
                            Title
                          </TableHead>
                          <TableHead className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                            Category
                          </TableHead>
                          <TableHead className="min-w-[200px] text-xs uppercase tracking-[0.2em] text-muted-foreground">
                            Tags
                          </TableHead>
                          <TableHead className="min-w-[280px] text-xs uppercase tracking-[0.2em] text-muted-foreground">
                            Initial prompt
                          </TableHead>
                          <TableHead className="min-w-[280px] text-xs uppercase tracking-[0.2em] text-muted-foreground">
                            Final prompt
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredRecords.map((record, index) => (
                          <TableRow
                            key={`${record.title}-${index}`}
                            className="cursor-pointer transition-colors hover:bg-secondary/50"
                            tabIndex={0}
                            onClick={() => setSelectedRecord(record)}
                            onKeyDown={(event) => {
                              if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                setSelectedRecord(record);
                              }
                            }}
                          >
                            <TableCell className="font-medium">
                              {record.title}
                            </TableCell>
                            <TableCell>
                              <Badge variant="secondary" className="capitalize">
                                {record.category}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-1.5">
                                {record.tags.slice(0, 3).map((tag) => (
                                  <Badge key={tag} variant="outline" className="text-xs">
                                    {tag}
                                  </Badge>
                                ))}
                                {record.tags.length > 3 && (
                                  <Badge variant="outline" className="text-xs">
                                    +{record.tags.length - 3}
                                  </Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="max-w-[280px]">
                              <Tooltip>
                                <TooltipTrigger className="line-clamp-2 text-left text-sm text-muted-foreground">
                                  {record.initialPrompt}
                                </TooltipTrigger>
                                <TooltipContent className="max-w-sm text-xs leading-relaxed">
                                  {record.initialPrompt}
                                </TooltipContent>
                              </Tooltip>
                            </TableCell>
                            <TableCell className="max-w-[280px]">
                              <Tooltip>
                                <TooltipTrigger className="line-clamp-2 text-left text-sm text-muted-foreground">
                                  {record.finalPrompt}
                                </TooltipTrigger>
                                <TooltipContent className="max-w-sm text-xs leading-relaxed">
                                  {record.finalPrompt}
                                </TooltipContent>
                              </Tooltip>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    {filteredRecords.length === 0 && (
                      <div className="p-10 text-center text-sm text-muted-foreground">
                        {error
                          ? `Unable to load prompts: ${error}`
                          : "No prompts match the current filters."}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-3">
                    {filteredRecords.map((record, index) => (
                      <Card
                        key={`${record.title}-${index}`}
                        className="group cursor-pointer border border-border/70 bg-card/90 p-4 transition hover:-translate-y-0.5 hover:shadow-[0_20px_40px_-30px_rgba(6,78,73,0.5)]"
                        onClick={() => setSelectedRecord(record)}
                        tabIndex={0}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            setSelectedRecord(record);
                          }
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                              {record.category}
                            </p>
                            <h3 className="mt-1 text-base font-semibold">
                              {record.title}
                            </h3>
                          </div>
                          <Badge variant="secondary" className="capitalize">
                            {record.category}
                          </Badge>
                        </div>
                        <p className="mt-3 line-clamp-3 text-sm text-muted-foreground">
                          {record.finalPrompt}
                        </p>
                        <div className="mt-4 flex flex-wrap gap-1.5">
                          {record.tags.slice(0, 4).map((tag) => (
                            <Badge key={tag} variant="outline" className="text-[10px]">
                              {tag}
                            </Badge>
                          ))}
                          {record.tags.length > 4 && (
                            <Badge variant="outline" className="text-[10px]">
                              +{record.tags.length - 4}
                            </Badge>
                          )}
                        </div>
                      </Card>
                    ))}
                    {filteredRecords.length === 0 && (
                      <div className="col-span-full text-center text-sm text-muted-foreground">
                        {error
                          ? `Unable to load prompts: ${error}`
                          : "No prompts match the current filters."}
                      </div>
                    )}
                  </div>
                )}
              </Card>
            </TabsContent>

            <TabsContent value="analytics" className="space-y-6">
              <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
                <Card className="border border-border/80 bg-card/80 p-6">
                  <div className="mb-4 flex items-center justify-between">
                    <div>
                      <h2 className="text-lg font-semibold">Category distribution</h2>
                      <p className="text-sm text-muted-foreground">
                        Where your prompts spend their time.
                      </p>
                    </div>
                    <Badge variant="secondary">{metrics.categories.length} categories</Badge>
                  </div>
                  <div className="h-[280px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={metrics.categories}>
                        <CartesianGrid strokeDasharray="4 4" stroke="hsl(var(--border))" />
                        <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} />
                        <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} />
                        <RechartsTooltip
                          cursor={{ fill: "hsl(var(--primary)/0.1)" }}
                          contentStyle={{
                            borderRadius: "12px",
                            border: "1px solid hsl(var(--border))",
                            background: "hsl(var(--card))",
                            fontSize: "12px"
                          }}
                        />
                        <Bar dataKey="value" fill="hsl(var(--primary))" radius={[12, 12, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                <Card className="border border-border/80 bg-card/80 p-6">
                  <div className="mb-4">
                    <h2 className="text-lg font-semibold">Top tags</h2>
                    <p className="text-sm text-muted-foreground">
                      Quick signals from your prompt vocabulary.
                    </p>
                  </div>
                  <div className="space-y-3">
                    {metrics.tags.map((tag) => (
                      <div key={tag.name} className="flex items-center justify-between">
                        <span className="text-sm font-medium">{tag.name}</span>
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-24 rounded-full bg-secondary">
                            <div
                              className="h-2 rounded-full bg-accent"
                              style={{
                                width: `${Math.min(100, (tag.value / Math.max(1, metrics.total)) * 120)}%`
                              }}
                            />
                          </div>
                          <Badge variant="outline" className="text-xs">
                            {tag.value}
                          </Badge>
                        </div>
                      </div>
                    ))}
                    {metrics.tags.length === 0 && (
                      <p className="text-sm text-muted-foreground">
                        No tags yet. Run `po enhance` to start collecting prompts.
                      </p>
                    )}
                  </div>
                </Card>
              </div>

              <Card className="border border-border/80 bg-card/80 p-6">
                <div className="mb-4 flex items-center gap-3">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-accent/30 text-accent-foreground">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold">Prompt snapshots</h2>
                    <p className="text-sm text-muted-foreground">
                      Recent titles and categories for quick scanning.
                    </p>
                  </div>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {records.slice(0, 6).map((record, index) => (
                    <Card key={`${record.title}-${index}`} className="border border-border/70 p-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold">{record.title}</h3>
                        <Badge variant="secondary" className="text-xs capitalize">
                          {record.category}
                        </Badge>
                      </div>
                      <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">
                        {record.finalPrompt}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-1">
                        {record.tags.slice(0, 4).map((tag) => (
                          <Badge key={tag} variant="outline" className="text-[10px]">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </Card>
                  ))}
                  {records.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                      No data available yet. Generate prompts to populate the dashboard.
                    </p>
                  )}
                </div>
              </Card>
            </TabsContent>
          </Tabs>
        </Card>
      </div>
    </div>
    <Toaster richColors position="top-right" />
    <Dialog
      open={Boolean(selectedRecord)}
      onOpenChange={(open) => {
        if (!open) {
          setSelectedRecord(null);
        }
      }}
    >
      <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl">
            {selectedRecord?.title ?? "Prompt details"}
          </DialogTitle>
          <DialogDescription>
            Full context for the selected prompt, including category, tags, and generated output.
          </DialogDescription>
        </DialogHeader>
        {selectedRecord && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary" className="capitalize">
                {selectedRecord.category}
              </Badge>
              {selectedRecord.tags.map((tag) => (
                <Badge key={tag} variant="outline" className="text-xs">
                  {tag}
                </Badge>
              ))}
            </div>
            <Separator />
            <div className="grid gap-4">
              <section className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                    Initial prompt
                  </h3>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => handleCopy(selectedRecord.initialPrompt)}
                    aria-label="Copy initial prompt"
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
                <div className="rounded-2xl border border-border/70 bg-secondary/40 p-4 text-sm leading-relaxed">
                  <pre className="whitespace-pre-wrap font-sans">{selectedRecord.initialPrompt}</pre>
                </div>
              </section>
              <section className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                    Final prompt
                  </h3>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => handleCopy(selectedRecord.finalPrompt)}
                    aria-label="Copy final prompt"
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
                <div className="rounded-2xl border border-border/70 bg-primary/5 p-4 text-sm leading-relaxed">
                  <pre className="whitespace-pre-wrap font-sans">{selectedRecord.finalPrompt}</pre>
                </div>
              </section>
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="secondary" onClick={() => setSelectedRecord(null)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </TooltipProvider>
  );
}

function normalizeRecords(records: PromptRecord[]): PromptRecord[] {
  return records
    .map((record) => ({
      title: String(record.title ?? "").trim(),
      tags: Array.isArray(record.tags)
        ? record.tags.map((tag) => String(tag).trim().toLowerCase()).filter(Boolean)
        : [],
      category: String(record.category ?? "other").trim().toLowerCase(),
      initialPrompt: String(record.initialPrompt ?? "").trim(),
      finalPrompt: String(record.finalPrompt ?? "").trim()
    }))
    .filter((record) => record.title && record.finalPrompt);
}

function StatCard({
  label,
  value,
  icon
}: {
  label: string;
  value: number;
  icon: ReactNode;
}) {
  return (
    <Card className="border border-border/70 bg-card/90 p-3 shadow-[0_20px_40px_-30px_rgba(6,78,73,0.5)]">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
          <p className="text-xl font-semibold">{value}</p>
        </div>
        <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
          {icon}
        </span>
      </div>
    </Card>
  );
}

export default App;
