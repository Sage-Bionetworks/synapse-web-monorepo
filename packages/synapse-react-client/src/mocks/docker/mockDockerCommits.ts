import { DockerCommit } from '@sage-bionetworks/synapse-client'

/** A repository's tags, newest first */
export const mockDockerCommits: DockerCommit[] = [
  {
    tag: 'latest',
    digest:
      'sha256:9b2a28eb47540823ea7a2a5f2d6c6e3f1c5a7f6b0a2c0e4b8d7c6f5e4d3c2b1a',
    createdOn: '2026-03-04T10:00:00.000Z',
  },
  {
    tag: 'v2',
    digest:
      'sha256:9b2a28eb47540823ea7a2a5f2d6c6e3f1c5a7f6b0a2c0e4b8d7c6f5e4d3c2b1a',
    createdOn: '2026-03-03T10:00:00.000Z',
  },
  {
    tag: 'v1',
    digest:
      'sha256:1f0e2d3c4b5a69788796a5b4c3d2e1f00112233445566778899aabbccddeeff0',
    createdOn: '2026-03-01T10:00:00.000Z',
  },
]
