import { AppError } from '../utils/AppError';

export type GitHubRepoSummary = {
  name: string;
  description: string;
  language: string;
  stars: number;
  forks: number;
  hasPages: boolean;
  topics: string[];
  updatedAt: string;
};

/** Fetch a GitHub user's 10 most recently updated public repositories. */
export async function fetchGitHubPortfolioRepos(
  githubUsername: string
): Promise<GitHubRepoSummary[]> {
  const response = await fetch(
    `https://api.github.com/users/${encodeURIComponent(githubUsername)}/repos?sort=updated&per_page=10`,
    {
      headers: {
        Accept: 'application/vnd.github.v3+json',
        'User-Agent': 'AI-Career-Copilot',
      },
    }
  );

  if (!response.ok) {
    throw new AppError('Failed to fetch GitHub profile or user not found', 400);
  }

  const repos = (await response.json()) as Array<Record<string, unknown>>;
  return repos.map((repo) => ({
    name: String(repo.name ?? ''),
    description: (repo.description as string) || 'No description',
    language: (repo.language as string) || 'Unknown',
    stars: Number(repo.stargazers_count ?? 0),
    forks: Number(repo.forks_count ?? 0),
    hasPages: Boolean(repo.has_pages),
    topics: Array.isArray(repo.topics) ? (repo.topics as string[]) : [],
    updatedAt: String(repo.updated_at ?? ''),
  }));
}
