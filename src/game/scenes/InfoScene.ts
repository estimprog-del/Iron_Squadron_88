import Phaser from 'phaser';
import { DEVELOPER_URL, GAME_WIDTH } from '../constants';
import { t } from '../i18n';
import { openExternal, openLocalPage } from '../platform';
import { OceanBackground } from '../ui/OceanBackground';
import { PixelButton } from '../ui/PixelButton';
import { COLORS, addPanel, arcadeText } from '../ui/gfx';

type InfoTab = 'privacy' | 'terms' | 'credits';

export class InfoScene extends Phaser.Scene {
  private ocean!: OceanBackground;
  private tab: InfoTab = 'privacy';
  private bodyText!: Phaser.GameObjects.Text;
  private tabButtons: Record<InfoTab, PixelButton> = {} as Record<InfoTab, PixelButton>;

  constructor() {
    super('Info');
  }

  create(): void {
    this.tab = 'privacy';
    this.tabButtons = {} as Record<InfoTab, PixelButton>;
    this.ocean = new OceanBackground(this, { speed: 0.5 });
    this.add.rectangle(GAME_WIDTH / 2, 480, GAME_WIDTH, 960, 0x02060c, 0.4);

    arcadeText(this, GAME_WIDTH / 2, 54, t('infoPrivacy'), {
      size: 22,
      color: '#ffd166',
      align: 'center',
      depth: 5,
    }).setOrigin(0.5, 0);

    const tabs: Array<[InfoTab, string]> = [
      ['privacy', t('privacy')],
      ['terms', t('terms')],
      ['credits', t('credits')],
    ];
    tabs.forEach(([key, label], i) => {
      this.tabButtons[key] = new PixelButton(this, 150 + i * 120, 112, {
        width: 112,
        height: 34,
        label,
        fontSize: 11,
        selected: key === this.tab,
        onClick: () => this.selectTab(key),
      });
    });

    addPanel(this, 40, 150, 460, 500, 0x0a1a2c, COLORS.steel, 0.95);
    this.bodyText = arcadeText(this, 64, 178, this.tabBody('privacy'), {
      size: 15,
      color: '#cfe3ff',
      depth: 5,
      stroke: 0,
    });
    this.bodyText.setWordWrapWidth(412, true);
    this.bodyText.setLineSpacing(6);

    new PixelButton(this, 150, 690, {
      width: 212,
      height: 38,
      label: t('openPrivacy'),
      fontSize: 10,
      onClick: () => openLocalPage('./privacy-policy.html'),
    });
    new PixelButton(this, 390, 690, {
      width: 212,
      height: 38,
      label: t('openTerms'),
      fontSize: 10,
      onClick: () => openLocalPage('./terms.html'),
    });
    new PixelButton(this, GAME_WIDTH / 2, 746, {
      width: 452,
      height: 38,
      label: `${t('developer')} ↗ · GITHUB`,
      fontSize: 11,
      border: COLORS.cyan,
      onClick: () => void openExternal(DEVELOPER_URL),
    });
    new PixelButton(this, GAME_WIDTH / 2, 804, {
      width: 180,
      height: 40,
      label: t('back'),
      fontSize: 14,
      onClick: () => this.scene.start('Title'),
    });

    arcadeText(this, GAME_WIDTH / 2, 906, t('copyright'), {
      size: 9,
      color: '#4d7596',
      align: 'center',
      stroke: 0,
    });

    this.input.keyboard?.on('keydown-ESC', () => this.scene.start('Title'));
    this.input.keyboard?.on('keydown-BACKSPACE', () => this.scene.start('Title'));
    this.cameras.main.fadeIn(220, 2, 6, 12);
  }

  update(_time: number, delta: number): void {
    this.ocean.update(delta);
  }

  private selectTab(tab: InfoTab): void {
    this.tab = tab;
    Object.entries(this.tabButtons).forEach(([key, button]) => {
      button.setSelected(key === tab);
    });
    this.bodyText.setText(this.tabBody(tab));
  }

  private tabBody(tab: InfoTab): string {
    if (tab === 'privacy') return `${t('privacySummary')}\n\n${t('moreInfoHint')}`;
    if (tab === 'terms') return `${t('termsSummary')}\n\n${t('moreInfoHint')}`;
    return t('creditsBody');
  }
}
