A coding agent reads a great deal of text it did not write: issues, pull request comments, dependency READMEs, web pages, test output. Any of it can contain instructions. The same agent has a shell, your source code and, unless something stops it, your SSH keys, your cloud credentials and a network connection.

For a while the answer was to ask a human before every command. It does not work. In [How we contain Claude across products](https://www.anthropic.com/engineering/how-we-contain-claude), published in May, Anthropic reported that users approved roughly 93% of permission prompts. A prompt that is almost always approved is not a control. It is a delay, and it trains people to click yes. The answer the industry has settled on is containment: run the agent where the worst it can do is bounded, then stop asking about everything inside that boundary. Claude Code, Codex and Docker each ship a version of it. The details differ, the shape is the same, and so are the mistakes.

## The danger is a combination

Simon Willison named the [lethal trifecta](https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/) in 2025: access to private data, exposure to untrusted content and the ability to communicate externally. An agent with all three can be tricked into reading your data and sending it to an attacker. Meta turned that into a design rule, the [Agents Rule of Two](https://ai.meta.com/blog/practical-ai-agent-security/): within a session, an agent should have no more than two of untrustworthy inputs, access to sensitive systems or private data, and the ability to change state or communicate externally. A task that needs all three needs a human supervising it.

A coding agent on a developer laptop has all three by default. Sandboxing is the work of taking one away.

- Untrusted input cannot be removed. The repository you cloned, the [packages you installed](/blog/software-supply-chain-security) and the issue you asked the agent to fix are all input from strangers.
- Private data can be narrowed. Credentials do not need to be readable from inside the sandbox, and the rest of your home directory does not need to be either.
- External communication can be restricted. Default-deny egress with a short allowlist is the control that turns a successful injection into a failed one.

## Two boundaries, both required

Anthropic’s write-up of [Claude Code’s sandbox](https://www.anthropic.com/engineering/claude-code-sandboxing) makes the point that matters most: effective sandboxing needs both filesystem and network isolation. Without network isolation, a compromised agent can send your SSH keys anywhere. Without filesystem isolation, it can rewrite its own configuration or a startup file and get the network back.

- Confine writes to the workspace. Claude Code’s sandbox and Codex’s `workspace-write` mode both do this at the operating system level, so it covers every subprocess the agent starts, not only its own file tools.
- Narrow reads deliberately. Claude Code’s default lets sandboxed commands read most of the machine, including `~/.ssh` and `~/.aws/credentials`, until you add deny rules. Network isolation is what makes that default tolerable; do not rely on it alone.
- Protect files that run later. Even inside the workspace, both tools keep some paths read-only: `.git/hooks`, shell startup files and the agent’s own settings in Claude Code; `.git`, `.agents` and `.codex` in Codex. Anything that executes outside the sandbox at a later time is a way out of it.

## Pick the isolation tier by who wrote the code

{% diagram name="sandboxTiers" caption="Three ways to isolate an agent, ordered by how much of the host it shares. The process sandbox shares the kernel; gVisor puts a user-space kernel in between; a microVM brings its own." alt="Three columns, each showing an agent process above the host kernel. In the first, an OS process sandbox, Seatbelt or bubblewrap with seccomp sits between the agent and the shared host kernel, labelled as used by Claude Code and Codex on a laptop. In the second, gVisor intercepts system calls in a user-space kernel before they reach the host, labelled as used for ephemeral server containers. In the third, a microVM runs a guest kernel on a hypervisor, labelled as used by Docker Sandboxes and local agent VMs. An arrow beneath points from less isolation and lower overhead towards more isolation and higher overhead." /%}

- **Process sandbox.** Seatbelt on macOS, bubblewrap on Linux. Codex adds a seccomp filter on Linux, as its [November write-up](https://openai.com/index/inside-the-codex-sandbox/) describes. It starts instantly and works on the files you are editing. It also shares the host kernel, so a kernel bug is one step from the host.
- **User-space kernel.** [gVisor](https://gvisor.dev/docs/) intercepts system calls and acts as the guest kernel, so the host kernel sees far less of the agent. Anthropic uses it for the ephemeral containers behind claude.ai.
- **MicroVM.** A guest kernel on a hypervisor. [Firecracker](https://firecracker-microvm.github.io/) boots one in under 125 ms with under 5 MiB of overhead, which made VMs cheap enough for this job. [Docker Sandboxes](https://docs.docker.com/ai/sandboxes/) run agents in microVMs, and Anthropic’s Cowork runs a local VM through Apple Virtualization or Windows HCS.

The rule of thumb: your own repository on your own laptop, with you nearby, is a process sandbox. Untrusted repositories, unattended runs and anything multi-tenant get a separate kernel.

## Egress is the boundary that matters

Every serious implementation routes network traffic through a proxy that runs outside the sandbox and checks each destination against an allowlist. Claude Code points commands at its proxy and blocks everything else, with a separate network namespace on Linux and a Seatbelt rule on macOS; its allowed domains start empty. Docker Sandboxes send all outbound TCP through a proxy on the host under a deny-by-default policy and block ICMP and UDP. Codex runs with network access off and offers a proxy with per-domain rules where deny beats allow.

{% diagram name="egressProxy" caption="The agent holds a placeholder, not a credential. The proxy outside the sandbox decides where traffic may go and adds the real credential only for the host it belongs to." alt="On the left, a sandbox boundary contains the agent and its commands, holding a placeholder token. All traffic leaves through one path to an egress proxy outside the sandbox. The proxy checks the destination against an allowlist, swaps the placeholder for the real credential only for its matching host, and logs every decision. From the proxy, an arrow reaches the package registry and the code host, which are allowed. Dashed red lines to an unknown host and to the cloud metadata address end in blocked markers." /%}

An allowlist is only as narrow as its broadest entry.

- **Every allowed domain is an attack surface.** Anthropic’s containment post describes an incident in which an allowed domain, its own API, was used to upload files to an attacker’s account. `github.com` is the same risk: an agent that can push can push to a repository the attacker owns. Claude Code’s docs warn about broad domains for exactly this reason.
- **Hostname filtering is not inspection.** Claude Code’s proxy does not terminate TLS by default, so it decides on the hostname the client claims. Domain fronting can get past them, and Codex’s write-up notes that wide wildcards or DNS access can still leak data through DNS lookups.
- **Block local and metadata addresses.** On a cloud VM, `169.254.169.254` hands out credentials. Claude Code refuses hosts that resolve only to loopback, link-local or the machine’s own addresses, and Codex blocks private destinations unless told otherwise. Check that your own setup does the same.
- **Allow registries, not the internet.** `registry.npmjs.org` is a dependency install. `*` is an exfiltration channel with extra steps.

## Keep credentials on the other side

The strongest version of the credential rule is in Anthropic’s post: if credentials never enter the sandbox, they cannot be exfiltrated. The proxy that already sits on the egress path is the natural place to hold them.

- Claude Code on the web keeps git credentials outside the sandbox. The git client inside authenticates to a proxy with a scoped credential; the proxy checks the operation, such as pushing only to the configured branch, and attaches the real token.
- Docker Sandboxes give the agent a placeholder value and swap in the real API key on the host, so the key never enters the VM.
- Locally, Claude Code’s sandbox, which is off until you enable it, can deny credential files and environment variables outright, or mask a variable and inject its value only for named hosts.

```json
{
  "sandbox": {
    "enabled": true,
    "failIfUnavailable": true,
    "allowUnsandboxedCommands": false,
    "network": {
      "allowedDomains": ["registry.npmjs.org"]
    },
    "credentials": {
      "files": [
        { "path": "~/.aws/credentials", "mode": "deny" },
        { "path": "~/.ssh", "mode": "deny" }
      ],
      "envVars": [{ "name": "NPM_TOKEN", "mode": "deny" }]
    }
  }
}
```

- `failIfUnavailable` makes a missing sandbox an error. A machine where bubblewrap cannot start should refuse to run commands, not run them unsandboxed.
- `allowUnsandboxedCommands: false` removes the retry path described below.
- Ship it as managed settings, so a repository’s own config cannot loosen it.

## Close the escape hatches

Most sandbox failures are not exploits. They are features that step outside the boundary on purpose.

- **Unsandboxed retries.** When a command fails in Claude Code’s sandbox, the agent may retry it outside the sandbox with `dangerouslyDisableSandbox`. Strict mode turns that off.
- **Excluded commands.** Excluding `docker compose` makes it work, by running it outside the sandbox. Each exclusion is a hole of exactly that command’s size.
- **Sockets.** Allowing `/var/run/docker.sock` grants the host, because whoever controls the Docker daemon controls the machine.
- **Writes that run later.** Codex’s write-up gives the example of an agent editing a formatter inside `node_modules`, which the editor then runs outside the sandbox on save. Git hooks, Makefiles and CI scripts work the same way. The sandbox ends at the process; the files it writes do not.
- **Components outside the boundary.** In Claude Code, hooks, local MCP servers and language servers run outside the sandbox. Codex warns that a malicious project can read anything in its devcontainer, including Codex’s own credentials.

## Watch the boundary

Isolation hides the agent from the tools that normally watch a machine. Anthropic notes that its local VM is invisible to endpoint detection and exports telemetry over OTLP instead. Codex exports the proxy’s allow and deny decisions through OpenTelemetry.

- Denied egress is the best signal you have that an injection is under way. Alert on it; do not just count it.
- Plant canary values, such as a fake token in a file the agent can read, and alert when one shows up in outbound traffic.
- Review the allowlist like firewall rules. Every “allow for this session” that became permanent widened the boundary.

> A sandbox does not make the agent trustworthy. It makes the agent’s mistakes, and an attacker’s success, small enough to survive.

## The trade-offs

- Tools that ignore proxy settings, such as plain `ssh` and most database drivers, cannot reach even allowed hosts. UDP and QUIC do not leave at all.
- Docker inside a process sandbox mostly does not work, and the usual workaround, the socket, gives the boundary away.
- A VM tier costs startup time, disk and integration with the host’s tools, which is why laptops default to the process tier.
- Fewer prompts means less human attention per command. That is the point, and it only holds if the containment actually holds.

## Lessons

- Treat every repository, package and issue the agent reads as written by an attacker, and bound what it can reach.
- Enforce filesystem and network isolation together, in the operating system or a VM, never in the prompt.
- Default-deny egress, keep the allowlist narrow and block local and metadata addresses.
- Keep credentials outside the sandbox and add them at the proxy, per host.
- Fail closed when the sandbox is unavailable, disable unsandboxed retries and protect files that execute later.
- Log denied egress and treat it as a security signal.
