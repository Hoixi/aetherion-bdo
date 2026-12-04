"use client";
import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Shield, Check } from "lucide-react";
import { useWorkspace } from "./workspace-provider";
import { membership } from "../lib/model";
import {
  PERMISSIONS,
  type Permission,
  type GuildRole,
} from "../lib/permissions";
import {
  saveGuildRole,
  deleteGuildRole,
  assignGuildRole,
} from "../lib/role-actions";
import { Dialog, EmptyState } from "./ui";
type ManagedMember = {
  userId: string;
  name: string;
  role: "owner" | "commander" | "member";
  roleId?: string;
};
export function RolesPage() {
  const { state, live, run, setModal } = useWorkspace();
  const [editing, setEditing] = useState<string | null>(null),
    [members, setMembers] = useState<ManagedMember[]>([]),
    [error, setError] = useState("");
  const owner = membership(state)?.role === "owner" && state.scope !== "ally";
  const roles = (state.roles ?? [])
    .filter((r) => r.guildId === state.activeGuildId)
    .sort(
      (a, b) => b.priority - a.priority || a.name.localeCompare(b.name, "tr"),
    );
  useEffect(() => {
    let stop = false;
    if (!owner) return;
    if (!live) {
      setMembers(
        state.memberships
          .filter((m) => m.guildId === state.activeGuildId)
          .map((m) => ({
            ...m,
            name: m.userId === state.actorId ? "Sen" : m.userId,
          })),
      );
      return;
    }
    fetch("/api/roles?guild=" + encodeURIComponent(state.activeGuildId))
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        if (!stop) setMembers(d.members);
      })
      .catch((e) => {
        if (!stop)
          setError(e instanceof Error ? e.message : "Üyeler okunamadı.");
      });
    return () => {
      stop = true;
    };
  }, [
    owner,
    live,
    state.memberships,
    state.activeGuildId,
    state.actorId,
    state.revision,
  ]);
  if (!owner)
    return (
      <EmptyState
        title="Rol yönetimi guild sahibine ait"
        description="Bu alandan üyelerin yönetim yetkileri belirlenir. Müttefik guild’lerin rolleri burada değiştirilemez."
      />
    );
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">YETKİLER & ROLLER</div>
          <h1>Herkesin görevi belli olsun.</h1>
          <p>
            Yetkiler yalnızca bu guild alanında geçerlidir. Üyeler varsayılan
            olarak savaş veya parti oluşturamaz.
          </p>
        </div>
        <button className="button primary" onClick={() => setEditing("new")}>
          <Plus size={16} />
          Yeni rol
        </button>
      </div>
      <div className="role-system-summary">
        <article>
          <Shield size={19} />
          <strong>Guild sahibi</strong>
          <p>
            Tüm guild ayarları, roller ve davetler. Bu rol silinemez veya
            Discord eşlemesiyle verilemez.
          </p>
        </article>
        <article>
          <Shield size={19} />
          <strong>Subay</strong>
          <p>
            Savaş, parti, rapor ve operasyon yönetimi. Guild sahipliği ve rol
            yönetimi vermez.
          </p>
        </article>
        <article>
          <Check size={19} />
          <strong>Üye</strong>
          <p>
            Profili ve kendi katılımını yönetir; yetki verilmedikçe
            operasyonları değiştiremez.
          </p>
        </article>
      </div>
      <section className="settings-card section-block">
        <div className="section-heading">
          <h2>Özel guild rolleri</h2>
          <span className="badge">{roles.length} rol</span>
        </div>
        {!roles.length && (
          <p className="muted">
            Henüz özel rol yok. Savaş yöneticisi, rapor sorumlusu veya yalnızca
            duyuru yetkili bir rol oluşturabilirsin.
          </p>
        )}
        <div className="custom-role-list">
          {roles.map((role) => (
            <article key={role.id}>
              <div>
                <h3>
                  <i style={{ backgroundColor: role.color }} />
                  {role.name}
                  <span className="badge">Öncelik {role.priority}</span>
                </h3>
                <p>
                  {role.permissions.length
                    ? role.permissions.map((p) => PERMISSIONS[p]).join(" · ")
                    : "Ek yönetim yetkisi yok"}
                </p>
                {role.discordRoleIds.length > 0 && (
                  <div className="role-id-list">
                    {role.discordRoleIds.map((id) => (
                      <code key={id}>{id}</code>
                    ))}
                  </div>
                )}
              </div>
              <div className="button-row">
                <button
                  className="icon-button"
                  aria-label={`${role.name} rolünü düzenle`}
                  onClick={() => setEditing(role.id)}
                >
                  <Pencil size={16} />
                </button>
                <button
                  className="icon-button danger-text"
                  aria-label={`${role.name} rolünü sil`}
                  onClick={() =>
                    setModal({
                      type: "confirm",
                      title: "Rol silinsin mi?",
                      description:
                        "Bu role bağlı üyeler standart Üye yetkilerine dönecek.",
                      confirm: () => {
                        void run(
                          (s) => deleteGuildRole(s, role.id),
                          "Rol silindi.",
                        );
                      },
                    })
                  }
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="settings-card section-block">
        <h2>Hesabı bağlı üyeler</h2>
        <p>
          Manuel atamalar Discord eşlemesinden önceliklidir. Guild sahibinin
          rolü değiştirilemez.
        </p>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <div className="role-member-list">
          {members.map((member) => (
            <div key={member.userId}>
              <span>
                <strong>{member.name}</strong>
                <small>{member.userId}</small>
              </span>
              {member.role === "owner" ? (
                <span className="badge highlighted">
                  Guild sahibi · korumalı
                </span>
              ) : (
                <label>
                  <span className="sr-only">{member.name} rolü</span>
                  <select
                    aria-label={`${member.name} rolü`}
                    value={member.roleId ?? `base:${member.role}`}
                    onChange={async (e) => {
                      const value = e.target.value;
                      const result = await run(
                        (s) =>
                          assignGuildRole(
                            s,
                            member.userId,
                            value.startsWith("base:")
                              ? {
                                  role:
                                    value === "base:commander"
                                      ? "commander"
                                      : "member",
                                }
                              : { role: "member", roleId: value },
                          ),
                        "Üye rolü güncellendi.",
                      );
                      setError(result.ok ? "" : result.error);
                    }}
                  >
                    <option value="base:member">Üye</option>
                    <option value="base:commander">
                      Subay · operasyon yönetimi
                    </option>
                    {roles.map((r) => (
                      <option value={r.id} key={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          ))}
        </div>
        <p className="field-hint">
          CSV ile eklenen oyuncu kaydı tek başına platform üyeliği vermez. Üye
          davetiyle Discord hesabını bağlayan üyeler bu listede görünür.
        </p>
      </section>
      {editing && (
        <RoleEditor
          key={editing}
          role={roles.find((r) => r.id === editing)}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
function RoleEditor({
  role,
  onClose,
}: {
  role?: GuildRole;
  onClose: () => void;
}) {
  const { run, busy } = useWorkspace();
  const [name, setName] = useState(role?.name ?? ""),
    [color, setColor] = useState(role?.color ?? "#DFB56F"),
    [priority, setPriority] = useState(role?.priority ?? 10),
    [ids, setIds] = useState(role?.discordRoleIds.join(", ") ?? ""),
    [permissions, setPermissions] = useState<Permission[]>(
      role?.permissions ?? [],
    ),
    [error, setError] = useState("");
  return (
    <Dialog
      title={role ? "Rolü düzenle" : "Yeni guild rolü"}
      wide
      onClose={onClose}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const result = await run(
            (s) =>
              saveGuildRole(
                s,
                {
                  name,
                  color,
                  priority,
                  discordRoleIds: ids
                    .split(",")
                    .map((v) => v.trim())
                    .filter(Boolean),
                  permissions,
                },
                role?.id,
              ),
            "Rol kaydedildi.",
          );
          if (result.ok) onClose();
          else setError(result.error);
        }}
      >
        <div className="form-grid">
          <label className="field">
            Rol adı
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={2}
              maxLength={40}
            />
          </label>
          <label className="field">
            Renk
            <input
              value={color}
              onChange={(e) => setColor(e.target.value)}
              pattern="#[0-9a-fA-F]{6}"
              required
              maxLength={7}
            />
          </label>
        </div>
        <label className="field">
          Discord rol ID’leri (virgülle ayır)
          <input
            value={ids}
            onChange={(e) => setIds(e.target.value)}
            placeholder="Örn. 1327570405070634522"
            autoComplete="off"
          />
        </label>
        <p className="field-hint">
          Bot bağlantısı doğrulandıktan sonra, eşleşen rollerden önceliği en
          yüksek olan uygulanır. Discord doğrulanamazsa otomatik yönetim yetkisi
          korunmaz.
        </p>
        <label className="field hex-input">
          Öncelik
          <input
            type="number"
            value={priority}
            onChange={(e) => setPriority(Number(e.target.value))}
            min={0}
            max={100}
            required
          />
        </label>
        <fieldset className="role-permission-fields">
          <legend>Guild içi işlem yetkileri</legend>
          {(Object.entries(PERMISSIONS) as [Permission, string][]).map(
            ([id, label]) => (
              <label className="check-field" key={id}>
                <input
                  type="checkbox"
                  checked={permissions.includes(id)}
                  onChange={(e) =>
                    setPermissions(
                      e.target.checked
                        ? [...permissions, id]
                        : permissions.filter((p) => p !== id),
                    )
                  }
                />
                <span>{label}</span>
              </label>
            ),
          )}
        </fieldset>
        <p className="field-hint">
          Bu roller başka guild’lere veya platform genelinde site yöneticiliğine
          erişim vermez.
        </p>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button className="button" type="button" onClick={onClose}>
            Vazgeç
          </button>
          <button className="button primary" disabled={busy}>
            {role ? "Güncelle" : "Rol oluştur"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
