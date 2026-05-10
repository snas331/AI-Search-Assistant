import { useState, useRef, useEffect } from "react";
import { useSearch } from "@workspace/api-client-react";
import { Search, Loader2, Link2, Terminal, ArrowRight, ExternalLink } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import ReactMarkdown from "react-markdown";

export default function Home() {
  const [query, setQuery] = useState("");
  const searchMutation = useSearch();

  const handleSearch = () => {
    if (!query.trim()) return;
    searchMutation.mutate({ data: { query: query.trim(), max_results: 5 } });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  const { data, isPending, isError, error } = searchMutation;

  return (
    <div className="min-h-[100dvh] w-full flex flex-col items-center pt-16 pb-8 px-4 sm:px-8 bg-background">
      <div className="w-full max-w-5xl flex flex-col gap-8">
        
        {/* Search Header */}
        <div className="flex flex-col items-center gap-6 mb-4">
          <div className="flex items-center gap-3">
            <Terminal className="w-8 h-8 text-primary" />
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">AI Search</h1>
          </div>
          
          <div className="w-full max-w-2xl relative group">
            <div className="absolute inset-0 bg-primary/20 blur-xl rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
            <div className="relative flex items-center bg-card border border-border rounded-xl shadow-lg overflow-hidden focus-within:border-primary focus-within:ring-1 focus-within:ring-primary transition-all">
              <Search className="w-5 h-5 ml-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask anything..."
                className="flex-1 border-0 bg-transparent text-base focus-visible:ring-0 focus-visible:ring-offset-0 px-4 py-6 text-foreground placeholder:text-muted-foreground"
                data-testid="input-search"
                disabled={isPending}
              />
              <Button 
                onClick={handleSearch} 
                disabled={isPending || !query.trim()}
                size="icon"
                className="mr-2 h-10 w-10 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground transition-colors"
                data-testid="button-search"
              >
                {isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : <ArrowRight className="w-5 h-5" />}
              </Button>
            </div>
          </div>
        </div>

        {/* Error State */}
        {isError && (
          <div className="w-full p-4 bg-destructive/10 border border-destructive/20 rounded-xl text-center">
            <p className="text-destructive font-medium">Failed to perform search. Please try again.</p>
          </div>
        )}

        {/* Content Area */}
        {isPending ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 w-full animate-in fade-in duration-500">
            <div className="lg:col-span-2 space-y-4 bg-card border border-border p-6 rounded-2xl shadow-sm">
              <Skeleton className="h-6 w-1/3 bg-muted" />
              <Skeleton className="h-4 w-full bg-muted" />
              <Skeleton className="h-4 w-[90%] bg-muted" />
              <Skeleton className="h-4 w-[95%] bg-muted" />
              <Skeleton className="h-4 w-2/3 bg-muted" />
            </div>
            <div className="space-y-4">
              <h3 className="text-sm font-medium text-muted-foreground flex items-center gap-2 uppercase tracking-wider">
                <Link2 className="w-4 h-4" /> Sources
              </h3>
              {[1, 2, 3].map(i => (
                <div key={i} className="bg-card border border-border p-4 rounded-xl space-y-3">
                  <div className="flex items-center gap-2">
                    <Skeleton className="w-4 h-4 rounded bg-muted" />
                    <Skeleton className="h-4 w-2/3 bg-muted" />
                  </div>
                  <Skeleton className="h-3 w-full bg-muted" />
                  <Skeleton className="h-3 w-4/5 bg-muted" />
                </div>
              ))}
            </div>
          </div>
        ) : data ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 w-full animate-in slide-in-from-bottom-4 duration-500">
            {/* AI Answer */}
            <div className="lg:col-span-2 bg-card border border-border rounded-2xl p-6 shadow-sm overflow-hidden">
              <div className="flex items-center gap-2 mb-6 pb-4 border-b border-border/50">
                <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                <h2 className="text-lg font-medium text-foreground">Answer</h2>
              </div>
              <div className="prose prose-invert prose-p:leading-relaxed prose-pre:bg-secondary prose-pre:border prose-pre:border-border max-w-none text-foreground/90" data-testid="text-answer">
                <ReactMarkdown>{data.answer}</ReactMarkdown>
              </div>
            </div>

            {/* Sources Panel */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium text-muted-foreground flex items-center gap-2 uppercase tracking-wider mb-2">
                <Link2 className="w-4 h-4" /> Sources ({data.results?.length || 0})
              </h3>
              <div className="flex flex-col gap-3">
                {data.results?.map((result, idx) => {
                  const domain = new URL(result.url).hostname;
                  return (
                    <a 
                      key={idx} 
                      href={result.url} 
                      target="_blank" 
                      rel="noreferrer"
                      className="group block bg-card border border-border p-4 rounded-xl hover:border-primary/50 hover:bg-secondary/50 transition-all shadow-sm"
                      data-testid={`link-source-${idx}`}
                    >
                      <div className="flex items-center gap-2 mb-2">
                        <img 
                          src={`https://www.google.com/s2/favicons?domain=${domain}&sz=32`} 
                          alt="" 
                          className="w-4 h-4 rounded-sm"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                        <h4 className="text-sm font-medium text-foreground line-clamp-1 group-hover:text-primary transition-colors flex-1">
                          {result.title}
                        </h4>
                        <ExternalLink className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-3 leading-relaxed">
                        {result.content}
                      </p>
                    </a>
                  );
                })}
                {(!data.results || data.results.length === 0) && (
                  <p className="text-sm text-muted-foreground italic">No web sources found.</p>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 text-center animate-in fade-in duration-700">
            <div className="w-16 h-16 rounded-2xl bg-secondary flex items-center justify-center mb-6">
              <Terminal className="w-8 h-8 text-primary" />
            </div>
            <h2 className="text-xl font-medium text-foreground mb-2">Ready to assist.</h2>
            <p className="text-muted-foreground max-w-md">
              Ask any question to get an AI-synthesized answer backed by real-time web search results.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
