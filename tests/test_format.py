"""Simulate drive changes while a format waits. Never run a disk command."""

import asyncio
from unittest.mock import AsyncMock

import pytest


@pytest.fixture
def disk():
    return {"type": "disk", "path": "/dev/sdtest", "name": "sdtest", "tran": "usb", "diskseq": "5",
            "model": "Test SSD", "size": 1_000_000, "children": [
                {"type": "part", "path": "/dev/sdtest1", "name": "sdtest1", "uuid": "original", "fstype": "ext4"}
            ]}


def test_only_offer_removable_drives(plugin, disk, monkeypatch):
    assert plugin.can_format(disk)
    assert not plugin.can_format(dict(disk, tran="sata"))
    assert not plugin.can_format(dict(disk, mountpoints=["/"]))
    part = disk["children"][0]
    part["mountpoints"] = ["/run/media/test/drive"]
    monkeypatch.setattr(plugin, "is_cartridge_mount", lambda mp: True)
    assert not plugin.can_format(disk)
    part["mountpoints"] = []
    part["children"] = [{"type": "crypt", "mountpoints": ["/home"]}]
    assert not plugin.can_format(disk)


@pytest.fixture
def queue_format(plugin, disk, monkeypatch):
    monkeypatch.setattr(plugin, "run", AsyncMock(return_value=(0, "", "")))
    monkeypatch.setattr(plugin, "unmount_disk", AsyncMock())
    monkeypatch.setattr(plugin, "enqueue", lambda job, work: (job, work))

    def queue(*snapshots):
        monkeypatch.setattr(plugin, "lsblk", AsyncMock(side_effect=([disk], *snapshots)))
        job, work = asyncio.run(plugin.Plugin().format_drive(disk["path"], plugin.drive_token(disk), "Games", None))
        asyncio.run(work(job))

    return queue


@pytest.mark.parametrize("change", [{"diskseq": "6"}, {"model": "Other SSD"}, {"children": []}, {"mountpoints": ["/"]}])
def test_drive_changed_in_queue(plugin, disk, queue_format, change):
    with pytest.raises(RuntimeError, match="drive changed"):
        queue_format([dict(disk, **change)])
    plugin.unmount_disk.assert_not_awaited()
    plugin.run.assert_not_awaited()


def test_drive_gone_after_unmount(plugin, disk, queue_format):
    with pytest.raises(RuntimeError, match="drive changed"):
        queue_format([disk], [])
    plugin.unmount_disk.assert_awaited_once_with(disk)
    plugin.run.assert_not_awaited()


def test_replacement_after_partitioning_never_reaches_mkfs(plugin, disk, queue_format):
    with pytest.raises(RuntimeError, match="drive changed"):
        queue_format([disk], [disk], [dict(disk, diskseq="7")])
    assert [call.args[0] for call in plugin.run.await_args_list] == ["wipefs", "wipefs", "parted", "udevadm"]


def test_drive_still_mounted_is_not_erased(plugin, disk, queue_format, monkeypatch):
    monkeypatch.setattr(plugin, "is_cartridge_mount", lambda mp: False)
    with pytest.raises(RuntimeError, match="still mounted"):
        queue_format([disk], [dict(disk, mountpoints=["/run/media/test/drive"])])
    plugin.run.assert_not_awaited()


def test_confirmed_drive_with_new_partition(plugin, disk, queue_format, monkeypatch, tmp_path):
    part = dict(disk["children"][0], uuid=None, fstype=None)
    monkeypatch.setattr(plugin, "mount_partition", AsyncMock(return_value=str(tmp_path)))
    monkeypatch.setattr(plugin, "worker", AsyncMock())
    monkeypatch.setattr(plugin.os.path, "exists", lambda path: path == part["path"])
    queue_format([disk], [disk], [dict(disk, children=[part])])
    assert [call.args[-1] for call in plugin.run.await_args_list if call.args[0] == "mkfs.ext4"] == [part["path"]]
    plugin.mount_partition.assert_awaited_once_with(part["path"], "Games")
    plugin.worker.assert_any_await("install-runtime", plugin.RUNTIME_SRC, str(tmp_path))
